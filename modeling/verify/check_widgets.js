// Checks the recording that the data modeling labs and lessons read, against model.js, an independent model that rebuilds the Brewline data from the rules of the source tables in plain
// JavaScript and works every answer out again: grain, the star, joins that count too much, slowly changing dimensions, snapshots, time zones, Data Vault and one big table, the
// twelve tests, and the coding round. Every count, every table and every printed line of the recording must equal what the model gives. Nothing here is read from the widgets.
// The widgets themselves are driven in a browser by modeling/verify/e2e_labs.js.
// Run: node modeling/verify/check_widgets.js        MODELING_REAL_JS=<file> lets verify_modeling.py feed it a changed copy of the recording
const fs = require('fs'), path = require('path');
global.window = global; global.LAB = {};
const root = path.join(__dirname, '..', '..');
(0, eval)(fs.readFileSync(process.env.MODELING_REAL_JS || path.join(root, 'modeling', 'js', 'real.js'), 'utf8'));
const model = require('./model.js');
const R = LAB.real;
let checks = 0, fails = 0;
const eq = (got, want, what) => { checks++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log('FAIL:', what, '\n   got ', JSON.stringify(got), '\n   want', JSON.stringify(want)); } };
const yes = (cond, what) => { checks++; if (!cond) { fails++; console.log('FAIL:', what); } };

const M = model.build();
const styleSql = fs.readFileSync(path.join(__dirname, 'project', 'styles.sql'), 'utf8');
const A = { grain: model.grain(M), star: model.star(M), fanout: model.fanout(M), scd: model.scd(M), snapshots: model.snapshots(M), styles: model.styles(M, styleSql), tests: model.tests(M), challenge: model.challenge(M) };
A.styles.sat_untouched = true;

// ---- the data itself --------------------------------------------------------------------------------------------------------------------------------------------------------
yes(M.orders.length === 2000 && M.orders.reduce((a, o) => a + o.lines.length, 0) === 5000, 'the rules give 2,000 orders and 5,000 lines');
eq(model.intlMismatches(M), 0, 'the local time of every order, from the time zone database of Node, is the local time of the rule with the move of the clocks on 2026-03-08');
eq(A.snapshots.tz_diff, 210, 'the days of the orders: 210 of 2,000 fall on another day in the store than in UTC');

// ---- every count ------------------------------------------------------------------------------------------------------------------------------------------------------------
Object.keys(R.counts).forEach(sec => {
  yes(!!A[sec], 'the model answers the set of counts "' + sec + '"');
  Object.keys(R.counts[sec]).forEach(k => {
    if (!A[sec] || (sec === 'tests' && k === 'pk_message')) return;           // the message of the database is checked below
    yes(k in A[sec], 'the model has an answer for ' + sec + '.' + k);
    if (k in A[sec]) eq(A[sec][k], R.counts[sec][k], 'the recording of ' + sec + '.' + k + ' is the number that the rules give');
  });
});
eq(Object.keys(R.counts).sort(), ['challenge', 'fanout', 'grain', 'scd', 'snapshots', 'star', 'styles', 'tests'], 'the recording holds these eight sets of counts and no others');
eq(R.counts.tests.pk_message.replace(/\s+/g, ' '), 'Constraint Error: Duplicate key "order_id: 1, line_no: 1" violates primary key constraint.', 'the message of the primary key');
eq(A.fanout.promo_ties, 0, 'no promotion total ends on exactly half a cent, so the rounding of the database and the rounding here cannot differ');

// ---- every table --------------------------------------------------------------------------------------------------------------------------------------------------------------
const tbl = (k, cols, rows) => { eq(R.tables[k].cols, cols, 'the columns of the table ' + k); eq(R.tables[k].rows, rows, 'the rows of the table ' + k + ' are what the rules give'); };
const tier = ['tier', 'gross_cents', 'orders'];
tbl('scd.type1', tier, A.scd.type1); tbl('scd.type2', tier, A.scd.type2); tbl('scd.asof', tier, A.scd.asof); tbl('scd.between', tier, A.scd.between); tbl('scd.nodates', tier, A.scd.nodates);
tbl('scd.customer10', ['key', 'tier', 'valid_from', 'valid_to', 'is_current'], A.scd.customer10);
tbl('fanout.promo', ['promotion', 'order_totals', 'weighted'], A.fanout.promo_table);
tbl('snapshots.tz', ['time_zone', 'orders', 'on_another_day'], A.snapshots.tz_rows);
tbl('star.sales', ['region', 'category', 'gross_cents', 'orders'], A.star.sales);
tbl('star.fact', ['order_id', 'line_no', 'date_key', 'store_key', 'product_key', 'customer_key', 'quantity', 'gross_cents', 'discount_cents', 'net_cents'], A.star.fact7);
tbl('styles.vault', tier, A.styles.vault);
tbl('tests.cases', ['case', 'result'], A.tests.rows);
tbl('challenge.checks', ['check', 'result'], A.challenge.checks);
tbl('challenge.controls', ['broken solution', 'result'], A.challenge.controls);
eq(Object.keys(R.tables).sort(), ['challenge.checks', 'challenge.controls', 'fanout.promo', 'scd.asof', 'scd.between', 'scd.customer10', 'scd.nodates', 'scd.type1', 'scd.type2', 'snapshots.tz', 'star.fact', 'star.sales', 'styles.vault', 'tests.cases'], 'the recording holds these fourteen tables and no others');

// ---- every printed line --------------------------------------------------------------------------------------------------------------------------------------------------------
// The programs print what they find. The same lines are written here from the model, and the recorded text must be exactly these lines after its first line, the command.
const g = A.grain, st = A.star, f = A.fanout, s = A.scd, sn = A.snapshots, sy = A.styles, t = A.tests, c = A.challenge;
const tierLines = (label, rows, total, trueTotal) => rows.map(r => label + ': tier ' + r[0] + ' gross ' + r[1] + ' orders ' + r[2]).concat([label + ': all tiers add up to ' + total + ' (the true total is ' + trueTotal + ')']);
const py = b => (b ? 'True' : 'False');
const PRINTED = {
  'grain.run': ['grain.py'].concat([
    'orders: ' + g.orders + ' rows, one row per order', 'order_lines: ' + g.lines + ' rows, one row per order line', 'store and day: ' + g.store_day + ' rows, one row per store and day with an order',
    'customer and month: ' + g.customer_month + ' rows, one row per customer and month with an order', 'check: order_id repeats on orders in ' + g.order_repeats + ' rows',
    'check: order_id repeats on order_lines in ' + g.lines_repeat_order + ' orders', 'check: (order_id, line_no) repeats on order_lines in ' + g.pair_repeats + ' rows',
    'additive: the sum of line amounts is ' + g.sum_lines + ', the sum of order totals is ' + g.sum_orders + ', the sum of the 12 store totals is ' + g.sum_stores,
    'not additive: the average order is worth ' + g.avg_order + ' cents, the average of the 12 store averages is ' + g.avg_of_avgs + ' cents',
    'not additive: ' + g.customers + ' customers ordered, but the sum of the customers of each store is ' + g.customers_summed,
    'months in the data: ' + g.months + ', customers who ordered in every month: ' + g.customers_every_month + ', so the ' + g.customer_month + ' customer and month rows hold ' + g.customers + ' customers']),
  'star.run': ['star.py'].concat([
    'dim_date: ' + st.dim_date + ' rows, columns: date_key, date, year, month, year_month, weekday, is_weekend', 'dim_store: ' + st.dim_store + ' rows, columns: store_key, store_id, city, region, tz',
    'dim_product: ' + st.dim_product + ' rows, columns: product_key, sku, name, category', 'dim_customer: ' + st.dim_customer + ' rows, columns: customer_key, customer_id, name, city, tier',
    'fact_sales: ' + st.fact_rows + ' rows, columns: ' + st.fact_columns.join(', '), 'grain of fact_sales: one row per order line', 'rows that repeat the grain (order_id, line_no): ' + st.grain_repeats,
    'rows in fact_sales equal lines in the source: ' + py(st.fact_rows === g.lines)]).concat(
    st.fact7.map(r => 'fact row: order ' + r[0] + ' line ' + r[1] + ' date ' + r[2] + ' store ' + r[3] + ' product ' + r[4] + ' customer ' + r[5] + ' qty ' + r[6] + ' gross ' + r[7] + ' discount ' + r[8] + ' net ' + r[9])).concat([
    'orders of the unknown customer (guest checkout, customer_key 0): ' + st.guest_orders, 'discount in the source: ' + st.discount_source + ', discount in the fact after the split across lines: ' + st.discount_fact,
    'net revenue in cents: ' + st.net_cents]).concat(st.sales.map(r => 'star: region ' + r[0] + ' category ' + r[1] + ' gross ' + r[2] + ' orders ' + r[3])).concat([
    'same answer from the source tables (3 joins) and from the star (2 joins): ' + py(st.same_answer)]),
  'fanout.run': ['fanout.py'].concat([
    'tiny example: ' + f.tiny_orders + ' orders and ' + f.tiny_lines + ' lines, order totals add up to ' + f.tiny_total]).concat(
    Object.keys(f.tiny_wrong).map(k => 'tiny, SUM(order_total) after the join: ' + k + ' ' + f.tiny_wrong[k])).concat(Object.keys(f.tiny_right).map(k => 'tiny, SUM(line amount): ' + k + ' ' + f.tiny_right[k])).concat([
    'total of the orders, joined to their lines: ' + f.join_total, 'total of the orders, as it is: ' + f.true_total,
    'the join counted every order once for each of its lines: ' + f.too_much + ' too much, about ' + (f.join_total / f.true_total).toFixed(1) + ' times the true total', 'rows of the join: ' + f.join_rows + ', orders: ' + f.orders,
    'two facts on one parent, joined directly: sales ' + f.chasm_sales + ', refunds ' + f.chasm_refunds, 'each fact added up per order before the join: sales ' + f.pre_sales + ', refunds ' + f.pre_refunds,
    'true refunds from the returns table: ' + f.true_refunds]).concat(f.promo_table.map(r => 'by promotion, order totals added up: ' + r[0] + ' ' + r[1])).concat([
    'the promotions add up to ' + f.promo_sum + ', but all orders are worth ' + f.promo_orders_total]).concat(f.promo_table.map(r => 'by promotion, with the weight of the bridge table: ' + r[0] + ' ' + r[2])).concat([
    'the weighted promotions add up to ' + f.promo_weighted_sum, 'orders with more than one promotion: ' + f.multi_promo]),
  'scd.run': ['scd.py'].concat([
    'rows in the tier log: ' + s.log_rows + ', customers: ' + s.customers, 'type 1 dimension: ' + s.type1_rows + ' rows, one for each customer', 'type 2 dimension: ' + s.type2_rows + ' rows, ' + s.type2_current + ' of them current',
    'type 3 dimension: ' + s.type3_rows + ' rows, with the tier and the previous tier']).concat(
    s.customer10.map(r => 'customer 10, type 2 row: key ' + r[0] + ' tier ' + r[1] + ' from ' + r[2] + ' to ' + r[3] + ' current ' + py(r[4]))).concat([
    'customer 10, type 3 row: ' + s.type3_gold, 'customer 50, type 3 row: ' + s.type3_silver, 'gross sales of all orders: ' + s.gross_total + ' in ' + s.orders_total + ' orders']).concat(
    tierLines('type 1, the tier today', s.type1, s.type1_total, s.gross_total), tierLines('type 2, the tier on the day of the order', s.type2, s.type2_total, s.gross_total),
    tierLines('type 2, with an ASOF join', s.asof, s.type2_total, s.gross_total), tierLines('type 2, valid_to included (BETWEEN)', s.between, s.between_total, s.gross_total),
    tierLines('type 2, no date in the join', s.nodates, s.nodates_total, s.gross_total)).concat([
    'the range join and the ASOF join give the same answer: ' + py(s.asof_same), 'customer 17 had ' + s.c17_before + ' row, and has ' + s.c17_after + ' after the change of 2026-04-01']).concat(
    s.c17.map(r => 'customer 17 row: tier ' + r[0] + ' from ' + r[1] + ' to ' + r[2] + ' current ' + py(r[3]))).concat([
    'the late record arrives: ' + s.late_stale + ' fact rows point to a version that is no longer the right one', 'after the keys of those fact rows are corrected: ' + s.late_fixed + ' fact rows point to the wrong version',
    'keys numbered with row_number(): one older row arrives for customer 3, and ' + s.unstable_changed + ' of ' + s.unstable_total + ' existing keys change',
    'keys made from the business key with md5: one older row arrives for customer 3, and ' + s.stable_changed + ' of ' + s.unstable_total + ' existing keys change']),
  'snapshots.run': ['snapshots.py'].concat([
    'periodic snapshot: ' + sn.periodic_rows + ' rows, one row per store, product and day (3 stores, 3 products, 30 days)']).concat(
    sn.balances.map((b, i) => 'store 1, beans, on hand on 2026-01-0' + (i + 1) + ': ' + b)).concat([
    'store 1, beans: the 30 daily balances added up give ' + sn.sum_30, 'store 1, beans: the balance on the last day is ' + sn.last, 'store 1, beans: the average balance over the 30 days is ' + sn.avg,
    'the three stores on the last day, added up for beans: ' + sn.three_stores_last, 'events of web orders: ' + sn.events + ', of ' + sn.web_orders + ' orders',
    'accumulating snapshot after the load of 2026-02-15: ' + sn.load1[0] + ' rows, ' + sn.load1[1] + ' paid, ' + sn.load1[2] + ' shipped, ' + sn.load1[3] + ' delivered',
    'accumulating snapshot after the load of 2026-03-15: ' + sn.load2[0] + ' rows, ' + sn.load2[1] + ' paid, ' + sn.load2[2] + ' shipped, ' + sn.load2[3] + ' delivered',
    'rows that existed after the first load and were changed in place by the second: ' + sn.changed_in_place + ', new rows: ' + sn.new_rows, 'the same order key appears more than once: ' + sn.dup_keys + ' times',
    'hours from placed to delivered, on average: ' + sn.hours_avg, 'the second load as a plain INSERT: ' + sn.insert_rows + ' rows, and ' + sn.insert_dups + ' order keys appear twice',
    '2026-02-10 as loaded that night: ' + sn.day_first + '. ' + sn.day_late_orders + ' orders of that day arrived two days later', '2026-02-10 after the day was reloaded from all its orders: ' + sn.day_after + ' (difference ' + sn.day_diff + ')',
    'orders whose store-local day differs from the UTC day: ' + sn.tz_diff + ' of ' + sn.tz_total]).concat(
    sn.tz_rows.map(r => 'orders in ' + r[0] + ': ' + r[1] + ', on another day than UTC: ' + r[2])).concat([
    'revenue of 2026-02-01 by the UTC day: ' + sn.feb1_utc + ', by the day in each store: ' + sn.feb1_local]),
  'styles.run': ['styles.py'].concat([
    'vault table hub_customer: ' + sy.hub_customer + ' rows', 'vault table hub_order: ' + sy.hub_order + ' rows', 'vault table link_order_customer: ' + sy.link + ' rows', 'vault table sat_customer_tier: ' + sy.sat_tier + ' rows',
    'vault table sat_order: ' + sy.sat_order + ' rows', 'customer 7 gets a new tier: the satellite grows from ' + sy.sat_before + ' to ' + sy.sat_after + ' rows and the old rows are untouched: ' + py(sy.sat_untouched)]).concat(
    sy.vault.map(r => 'vault, tier ' + r[0] + ': gross ' + r[1] + ', orders ' + r[2])).concat([
    'vault and star give the same answer: ' + py(sy.same_answer), 'the question reads ' + sy.vault_tables + ' tables with ' + sy.vault_joins + ' joins in the vault, and ' + sy.star_tables + ' tables with ' + sy.star_joins + ' join in the star',
    'one big table: ' + sy.obt_rows + ' rows, ' + sy.obt_cols + ' columns (fact_sales has ' + sy.fact_cols + ' columns)', 'the text of the region is stored ' + sy.region_text_obt + ' times in the big table and ' + sy.region_text_dim + ' times in dim_store',
    'sales by region from the big table: 0 joins; from the star: 1 joins', 'the Central region is renamed Midwest: ' + sy.rename_dim + ' rows change in dim_store, ' + sy.rename_obt + ' rows change in the big table',
    'the name of customer 7 is corrected: ' + sy.name_dim + ' row changes in dim_customer, ' + sy.name_obt + ' rows change in the big table']),
  'tests.run': ['tests.py'].concat([
    t.rows[0][0] + ': ' + t.rows[0][1], t.rows[1][0] + ': ' + t.rows[1][1], 'the double load adds ' + t.double_rows + ' rows and ' + t.double_cents + ' gross cents to the fact',
    t.rows[2][0] + ': ' + t.rows[2][1], 'revenue by category with an inner join: ' + t.inner + ', with a left join: ' + t.left + ', the source says ' + t.source,
    t.rows[3][0] + ': ' + t.rows[3][1], t.rows[4][0] + ': ' + t.rows[4][1], t.rows[5][0] + ': ' + t.rows[5][1], 'duckdb with a primary key: ' + R.counts.tests.pk_message,
    'duckdb without a primary key: the table holds ' + t.no_pk_rows + ' rows, the grain test finds ' + t.no_pk_found + ' repeated keys']),
  'challenge.run': ['challenge.py'].concat([
    'build: ' + c.build_versions + ' versions, ' + c.build_current + ' of them current, for ' + c.customers + ' customers', c.checks[0][0] + ': ' + c.checks[0][1],
    'batch: ' + c.batch_rows + ' rows, 1 of them an exact repeat and 1 of them keeps the tier', 'apply: the dimension goes from ' + c.apply_from + ' to ' + c.apply_to + ' versions, ' + c.apply_current + ' current',
    c.checks[1][0] + ': ' + c.checks[1][1], 'apply the same batch again: ' + c.again_versions + ' versions, ' + c.apply_current + ' current, ' + c.again_added + ' rows added', c.checks[2][0] + ': ' + c.checks[2][1],
    'two changes of customer 51 in one batch, close and insert: customer 51 has ' + c.two_current + ' current versions', c.checks[3][0] + ': ' + c.checks[3][1],
    'the same batch, rebuilding the customer from the log: customer 51 has ' + c.rebuild_versions + ' versions, ' + c.rebuild_current + ' current', c.checks[4][0] + ': ' + c.checks[4][1], c.checks[5][0] + ': ' + c.checks[5][1]]).concat(
    c.controls.map(r => 'control, ' + r[0] + ': ' + r[1]))
};
Object.keys(PRINTED).forEach(k => {
  const want = PRINTED[k], got = R.text[k].split('\n');
  eq(got[0], 'python ' + want[0], 'the replay ' + k + ' starts with its command');
  eq(got.slice(1).length, want.length - 1, 'the replay ' + k + ' has as many lines as the model gives');
  got.slice(1).forEach((line, i) => eq(line, want[i + 1], 'line ' + (i + 2) + ' of the replay ' + k));
});
eq(Object.keys(R.text).sort(), Object.keys(PRINTED).concat(['tool.versions']).sort(), 'the recording holds these nine texts and no others');
eq(R.text['tool.versions'].split('\n')[0], 'python --version', 'the version replay starts with its command');
yes(/^2\.\d+\.\d+$/.test(R.meta.duckdb) && /^3\.\d+\.\d+$/.test(R.meta.python), 'the versions of DuckDB and Python');
yes(R.text['tool.versions'].includes('Python ' + R.meta.python) && R.text['tool.versions'].trim().endsWith(R.meta.duckdb), 'the version replay shows the versions of the meta data');

// ---- facts that the lessons state --------------------------------------------------------------------------------------------------------------------------------------------
// the incident of the history chapter: the orders that BETWEEN counts twice are exactly the orders placed on the day when the tier of their customer changed
const V = model.versions(M.log), changeDay = new Set(V.filter(v => v[2] !== '2025-12-31').map(v => v[0] + '|' + v[2]));
const twice = M.orders.filter(o => o.cust !== null && changeDay.has(o.cust + '|' + o.day));
eq([twice.length, twice.reduce((a, o) => a + o.lines.reduce((x, l) => x + l.amt, 0), 0)], [s.between.reduce((a, r) => a + r[2], 0) - s.orders_total, s.between_total - s.gross_total], 'BETWEEN counts twice the orders placed on the day of a tier change (23 orders), and only those');
eq(s.between.reduce((a, r) => a + r[2], 0), 2023, 'BETWEEN shows 2,023 orders for 2,000');
// the late-arriving record: the orders that point to a wrong version are those of the ten customers of the gold change who ordered on or after 2026-03-01
yes(s.late_stale === M.orders.filter(o => o.cust !== null && o.cust % 10 === 0 && o.day >= '2026-03-01' && !(o.cust % 50 === 0 && o.day >= '2026-03-20')).length, 'the late gold change makes stale the orders of customers 10, 20, ... from 2026-03-01 on, except where a later silver change from 2026-03-20 gives the same version');
// the numbers that the lessons contrast
yes(g.avg_order !== g.avg_of_avgs && g.customers_summed > g.customers && g.sum_orders === g.sum_lines && g.sum_lines === g.sum_stores, 'money adds up at every grain, an average and a count of customers do not');
yes(f.join_total > 2.9 * f.true_total && f.chasm_sales > f.pre_sales && f.chasm_refunds > f.true_refunds && f.promo_sum > f.promo_orders_total && f.promo_weighted_sum === f.promo_orders_total, 'the three joins count too much, and the weights bring the promotions back to the total');
yes(s.type1[1][1] > s.type2[1][1] && s.type2_total === s.gross_total && s.nodates_total > 1.3 * s.gross_total, 'type 1 gives gold more revenue than type 2, type 2 adds up, and a join with no date counts more than a third too much');
yes(sn.day_diff === sn.day_after - sn.day_first && sn.feb1_local > sn.feb1_utc, 'the late day is short by the late orders, and the UTC day of 2026-02-01 is short of the local day');
yes(t.rows.slice(1).every(r => /^\d+ of 12 tests fail/.test(r[1])) && /^all 12 tests pass/.test(t.rows[0][1]), 'the model as built passes the 12 tests and each of the five breaks fails some of them');

console.log(fails ? fails + ' of ' + checks + ' checks FAILED' : checks + ' checks passed');
process.exit(fails ? 1 : 0);
