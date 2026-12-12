// An independent model of the Brewline source system and of every number that the data modeling labs and lessons read.
// It rebuilds the data from the rules of modeling/verify/project/source.sql in plain JavaScript (no SQL, no DuckDB, no js/real.js) and works every answer out again:
// grain, the star, joins that count too much, slowly changing dimensions, snapshots and late data, time zones, Data Vault and one big table, the twelve tests of a model,
// and the coding round with its four broken solutions. verify/check_widgets.js compares this model with the recording, and verify/e2e_labs.js compares it with the screen.
//
// Time zones: the stores sit in New York (UTC-5), Chicago (UTC-6) and Los Angeles (UTC-8). The United States moves the clocks one hour forward on the second Sunday of March at 02:00
// (2026-03-08), so every local time of the data from 06:00 on that day is already summer time. The orders only have local times from 06:00 to 19:59, so the rule is "from that
// day on, one hour less". model.intlMismatches() asks the time zone database of Node (Intl) for the same local time of each order as a second opinion.
'use strict';
const crypto = require('crypto');

const HOUR = 3600e3, DAY = 86400e3, MIN = 60e3;
const iso = ms => new Date(ms).toISOString();
const dayOf = ms => iso(ms).slice(0, 10);
const ms = (d) => Date.parse(d + 'T00:00:00Z');
const md5 = s => crypto.createHash('md5').update(s).digest('hex');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sum = a => a.reduce((x, y) => x + y, 0);
const END = '9999-12-31';

const STORES = [[1, 'Boston', 'East', 'America/New_York'], [2, 'Philadelphia', 'East', 'America/New_York'], [3, 'New York', 'East', 'America/New_York'], [4, 'Washington', 'East', 'America/New_York'],
  [5, 'Chicago', 'Central', 'America/Chicago'], [6, 'Minneapolis', 'Central', 'America/Chicago'], [7, 'Dallas', 'Central', 'America/Chicago'], [8, 'Austin', 'Central', 'America/Chicago'],
  [9, 'Seattle', 'West', 'America/Los_Angeles'], [10, 'Portland', 'West', 'America/Los_Angeles'], [11, 'San Francisco', 'West', 'America/Los_Angeles'], [12, 'Los Angeles', 'West', 'America/Los_Angeles']];
const STANDARD = { 'America/New_York': -5, 'America/Chicago': -6, 'America/Los_Angeles': -8 };
// the products in the order of their sku, because the lines pick a product by its position in that order
const PRODUCTS = [['BAG', 'Bagel', 'Food', 280], ['BEA', 'Beans 250 g', 'Retail', 1400], ['CAP', 'Cappuccino', 'Coffee', 450], ['CAR', 'Gift card', 'Retail', 2000], ['CHA', 'Chai latte', 'Tea', 480],
  ['CRO', 'Croissant', 'Food', 350], ['ESP', 'Espresso', 'Coffee', 300], ['LAT', 'Latte', 'Coffee', 450], ['MOC', 'Mocha', 'Coffee', 500], ['MUF', 'Muffin', 'Food', 320], ['MUG', 'Mug', 'Retail', 1200],
  ['TEA', 'Black tea', 'Tea', 300]];
const PROMOS = { 1: 'Spring', 2: 'Loyalty', 3: 'App only' };

// the second Sunday of March 2026, worked out from the calendar
const march1 = new Date(Date.UTC(2026, 2, 1)).getUTCDay();
const DST_FROM = Date.UTC(2026, 2, 1 + ((7 - march1) % 7) + 7);

function build() {
  // ---- the tier log of the customers ----------------------------------------------------------------------------------------------------------------------------------
  const log = [];
  for (let c = 1; c <= 200; c++) log.push([c, 'bronze', '2025-12-31']);
  for (let c = 1; c <= 200; c++) if (c % 5 === 0) log.push([c, 'silver', '2026-02-01']);
  for (let c = 1; c <= 200; c++) if (c % 10 === 0) log.push([c, 'gold', '2026-03-01']);
  for (let c = 1; c <= 200; c++) if (c % 50 === 0) log.push([c, 'silver', '2026-03-20']);

  // ---- orders, lines, returns, promotions -------------------------------------------------------------------------------------------------------------------------------
  const orders = [];
  for (let i = 1; i <= 2000; i++) {
    const store = 1 + (i % 10 < 4 ? i % 3 : (i * 7) % 12), st = STORES[store - 1];
    const localMs = Date.UTC(2026, 0, 1) + ((i * 37) % 90) * DAY + (6 + (i * 5 + Math.floor(i / 7)) % 14) * HOUR + ((i * 11) % 60) * MIN;
    const offset = STANDARD[st[3]] + (localMs >= DST_FROM ? 1 : 0);
    const placed = localMs - offset * HOUR;
    const lines = [];
    for (let l = 1; l <= 1 + i % 4; l++) {
      const p = PRODUCTS[(i * 5 + l * 7 + Math.floor(i / 12)) % 12], qty = 1 + (i + l) % 3;
      lines.push({ no: l, sku: p[0], cat: p[2], qty, price: p[3], amt: qty * p[3], key: (i * 5 + l * 7 + Math.floor(i / 12)) % 12 + 1 });
    }
    const total = sum(lines.map(x => x.amt));
    orders.push({ id: i, cust: i % 20 === 0 ? null : 1 + (i * 13) % 200, store, region: st[2], tz: st[3], channel: ['app', 'store', 'web'][i % 3],
      local: localMs, day: dayOf(localMs), month: dayOf(localMs).slice(0, 7), placed, utcDay: dayOf(placed), lines, total, discount: i % 7 === 0 ? Math.floor((total + 5) / 10) : 0 });
  }
  const returns = [];
  orders.forEach(o => { if (o.id % 17 === 0) o.lines.filter(l => l.no <= 2).forEach(l => returns.push({ order: o.id, line: l.no, refund: l.amt })); });
  const orderPromos = [];
  orders.forEach(o => { if (o.id % 3 === 0) orderPromos.push([o.id, 3]); if (o.id % 5 === 0) orderPromos.push([o.id, 2]); if (o.id % 11 === 0) orderPromos.push([o.id, 1]); });
  return { log, orders, returns, orderPromos };
}

// the local time of each order again, from the time zone database of Node: how many orders disagree with the rule of this file
function intlMismatches(M) {
  let bad = 0;
  M.orders.forEach(o => {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: o.tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const p = {}; f.formatToParts(new Date(o.placed)).forEach(x => { p[x.type] = x.value; });
    if (p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':00.000Z' !== iso(o.local)) bad++;
  });
  return bad;
}

const groups = (items, keyOf) => { const m = new Map(); items.forEach(x => { const k = keyOf(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return m; };
const lines = M => M.orders.flatMap(o => o.lines.map(l => ({ o, l })));

// ---- grain ----------------------------------------------------------------------------------------------------------------------------------------------------------------
function grain(M) {
  const O = M.orders, L = lines(M), byStore = groups(O, o => o.store), withCust = O.filter(o => o.cust !== null);
  const months = new Set(O.map(o => o.month));
  const perCust = groups(withCust, o => o.cust);
  return {
    orders: O.length, lines: L.length, store_day: new Set(O.map(o => o.store + '|' + o.day)).size, customer_month: new Set(withCust.map(o => o.cust + '|' + o.month)).size,
    order_repeats: 0, lines_repeat_order: O.filter(o => o.lines.length > 1).length, pair_repeats: L.length - new Set(L.map(x => x.o.id + '|' + x.l.no)).size,
    sum_lines: sum(L.map(x => x.l.amt)), sum_orders: sum(O.map(o => o.total)), sum_stores: sum([...byStore.values()].map(g => sum(g.map(o => o.total)))),
    avg_order: Math.round(sum(O.map(o => o.total)) / O.length), avg_of_avgs: Math.round(sum([...byStore.values()].map(g => sum(g.map(o => o.total)) / g.length)) / byStore.size),
    customers: perCust.size, customers_summed: sum([...byStore.values()].map(g => new Set(g.filter(o => o.cust !== null).map(o => o.cust)).size)),
    months: months.size, customers_every_month: [...perCust.values()].filter(g => new Set(g.map(o => o.month)).size === months.size).length
  };
}

// ---- the star -------------------------------------------------------------------------------------------------------------------------------------------------------------
function factRows(M) {
  const out = [];
  M.orders.forEach(o => {
    const shares = o.lines.map(l => Math.floor(o.discount * l.amt / o.total)), rest = o.discount - sum(shares);
    o.lines.forEach((l, i) => {
      const disc = shares[i] + (l.no === 1 ? rest : 0);
      out.push({ order: o.id, line: l.no, date_key: +o.day.replace(/-/g, ''), store_key: o.store, product_key: l.key, customer_key: o.cust === null ? 0 : o.cust, quantity: l.qty, gross: l.amt, discount: disc, net: l.amt - disc,
        region: o.region, category: l.cat });
    });
  });
  return out;
}

function star(M) {
  const F = factRows(M), O = M.orders;
  const dates = []; for (let t = ms('2026-01-01'); t <= ms('2026-04-10'); t += DAY) dates.push(dayOf(t));
  const g = groups(F, f => f.region + '|' + f.category), sales = [...g.keys()].sort().map(k => { const [r, c] = k.split('|'); return [r, c, sum(g.get(k).map(f => f.gross)), new Set(g.get(k).map(f => f.order)).size]; });
  return {
    dim_date: dates.length, dim_store: STORES.length, dim_product: PRODUCTS.length, dim_customer: 1 + new Set(M.log.map(r => r[0])).size, fact_rows: F.length,
    grain_repeats: F.length - new Set(F.map(f => f.order + '|' + f.line)).size, guest_orders: new Set(F.filter(f => f.customer_key === 0).map(f => f.order)).size,
    discount_source: sum(O.map(o => o.discount)), discount_fact: sum(F.map(f => f.discount)), net_cents: sum(F.map(f => f.net)),
    fact_columns: ['order_id', 'line_no', 'date_key', 'store_key', 'product_key', 'customer_key', 'quantity', 'gross_cents', 'discount_cents', 'net_cents'],
    sales, fact7: F.filter(f => f.order === 7 || f.order === 14).map(f => [f.order, f.line, f.date_key, f.store_key, f.product_key, f.customer_key, f.quantity, f.gross, f.discount, f.net]),
    same_answer: JSON.stringify(sales) === JSON.stringify(sourceSales(M))
  };
}
// the same question asked of the source rows
function sourceSales(M) {
  const g = groups(lines(M), x => x.o.region + '|' + x.l.cat);
  return [...g.keys()].sort().map(k => { const [r, c] = k.split('|'); return [r, c, sum(g.get(k).map(x => x.l.amt)), new Set(g.get(k).map(x => x.o.id)).size]; });
}

// ---- joins that count too much --------------------------------------------------------------------------------------------------------------------------------------------
function fanout(M) {
  const O = M.orders, L = lines(M), R = M.returns;
  const tinyOrders = [[1001, 'Boston', 1500], [1002, 'Boston', 900], [1003, 'Austin', 700]];
  const tinyLines = [[1001, 500], [1001, 400], [1001, 600], [1002, 900], [1003, 300], [1003, 400]];
  const tiny = (f) => { const r = {}; tinyLines.forEach(l => { const o = tinyOrders.find(x => x[0] === l[0]); r[o[1]] = (r[o[1]] || 0) + f(o, l); }); const sorted = {}; Object.keys(r).sort().forEach(k => { sorted[k] = r[k]; }); return sorted; };
  const retOf = id => R.filter(r => r.order === id), nRet = id => retOf(id).length;
  const joinTotal = sum(L.map(x => x.o.total)), trueTotal = sum(O.map(o => o.total));
  // two children on one parent: every line is repeated once for each return of its order, and every return once for each line
  const chasmSales = sum(O.map(o => sum(o.lines.map(l => l.amt)) * Math.max(1, nRet(o.id))));
  const chasmRefunds = sum(O.map(o => o.lines.length * sum(retOf(o.id).map(r => r.refund))));
  const byOrder = groups(M.orderPromos, p => p[0]);
  const names = Object.keys(PROMOS).map(Number).sort((a, b) => cmp(PROMOS[a], PROMOS[b]));
  const total = new Map(O.map(o => [o.id, o.total]));
  const promoRows = names.map(p => {
    const mine = M.orderPromos.filter(x => x[1] === p), plain = sum(mine.map(x => total.get(x[0])));
    // the weight of an order is one share for each of its promotions. Sixths make it exact: 6/k is a whole number for k = 1, 2, 3. The value is rounded half up, as the database rounds.
    const sixths = sum(mine.map(x => total.get(x[0]) * (6 / byOrder.get(x[0]).length)));
    return [PROMOS[p], plain, Math.floor((sixths + 3) / 6), sixths % 6 === 3];
  });
  const tw = tiny((o) => o[2]), tr = tiny((o, l) => l[1]);
  return {
    tiny_orders: tinyOrders.length, tiny_lines: tinyLines.length, tiny_total: sum(tinyOrders.map(o => o[2])), tiny_wrong: tw, tiny_right: tr,
    join_total: joinTotal, true_total: trueTotal, too_much: joinTotal - trueTotal, factor: Math.round(joinTotal / trueTotal * 10) / 10, join_rows: L.length, orders: O.length,
    chasm_sales: chasmSales, chasm_refunds: chasmRefunds, pre_sales: sum(L.map(x => x.l.amt)), pre_refunds: sum(R.map(r => r.refund)), true_refunds: sum(R.map(r => r.refund)),
    promo_sum: sum(promoRows.map(r => r[1])), promo_orders_total: sum([...byOrder.keys()].map(id => total.get(id))), promo_weighted_sum: sum(promoRows.map(r => r[2])), multi_promo: [...byOrder.values()].filter(g => g.length > 1).length,
    promo_table: promoRows.map(r => [r[0], r[1], r[2]]), promo_ties: promoRows.filter(r => r[3]).length
  };
}

// ---- slowly changing dimensions -------------------------------------------------------------------------------------------------------------------------------------------
// the versions of a type 2 dimension, from a log of [customer, tier, day]: each log row is a version that lasts until the day of the next one
function versions(log) {
  const out = [];
  groups([...log].sort((a, b) => a[0] - b[0] || cmp(a[2], b[2])), r => r[0]).forEach(g => g.forEach((r, i) => out.push([r[0], r[1], r[2], i + 1 < g.length ? g[i + 1][2] : END, i + 1 === g.length])));
  return out;
}
const key8 = (c, day) => md5(c + '|' + day).slice(0, 8);
const tierTable = pairs => { const g = {}; pairs.forEach(([t, c]) => { const r = g[t] || (g[t] = [0, 0]); r[0] += c; r[1]++; }); return Object.keys(g).sort().map(t => [t, g[t][0], g[t][1]]); };

function scd(M) {
  const V = versions(M.log), byCust = groups(V, v => v[0]), O = M.orders;
  const gross = o => sum(o.lines.map(l => l.amt));
  const today = c => { const g = byCust.get(c); return g[g.length - 1][1]; };
  const at = (c, day) => byCust.get(c).filter(v => v[2] <= day && day < v[3]);
  const type1 = tierTable(O.map(o => [o.cust === null ? 'unknown' : today(o.cust), gross(o)]));
  const type2 = tierTable(O.map(o => [o.cust === null ? 'unknown' : (at(o.cust, o.day)[0] || [0, 'unknown'])[1], gross(o)]));
  // the latest version that started on or before the day: what an ASOF join does
  const asof = tierTable(O.map(o => { if (o.cust === null) return ['unknown', gross(o)]; const c = byCust.get(o.cust).filter(v => v[2] <= o.day); return [c[c.length - 1][1], gross(o)]; }));
  const between = tierTable(O.flatMap(o => { if (o.cust === null) return [['unknown', gross(o)]]; return byCust.get(o.cust).filter(v => v[2] <= o.day && o.day <= v[3]).map(v => [v[1], gross(o)]); }));
  const nodates = tierTable(O.flatMap(o => o.cust === null ? [['unknown', gross(o)]] : byCust.get(o.cust).map(v => [v[1], gross(o)])));
  const t3 = c => { const g = byCust.get(c), p = g.length > 1 ? g[g.length - 2][1] : 'none'; return 'tier ' + g[g.length - 1][1] + ', previous tier ' + p; };
  // a record that arrives late: the gold change of 2026-03-01 is missing when the facts are loaded
  const early = V.filter(v => !(v[1] === 'gold' && v[2] === '2026-03-01')), earlyBy = groups(versions(M.log.filter(r => !(r[1] === 'gold' && r[2] === '2026-03-01'))), v => v[0]);
  const asofDay = (g, day) => { const c = g.filter(v => v[2] <= day); return c.length ? c[c.length - 1][2] : null; };
  const stale = O.filter(o => o.cust !== null && asofDay(earlyBy.get(o.cust), o.day) !== asofDay(byCust.get(o.cust), o.day)).length;
  // keys: numbered by the position of the row, or made from the business key
  const rank = (log) => { const m = new Map(); versions(log).forEach((v, i) => m.set(v[0] + '|' + v[2], i + 1)); return m; };
  const r1 = rank(M.log), r2 = rank(M.log.concat([[3, 'bronze', '2025-06-01']]));
  const h = (log) => { const m = new Map(); versions(log).forEach(v => m.set(v[0] + '|' + v[2], key8(v[0], v[2]))); return m; };
  const h1 = h(M.log), h2 = h(M.log.concat([[3, 'bronze', '2025-06-01']]));
  const c17 = V.filter(v => v[0] === 17), c17after = versions(M.log.concat([[17, 'silver', '2026-04-01']])).filter(v => v[0] === 17);
  return {
    log_rows: M.log.length, customers: byCust.size, type1_rows: byCust.size, type2_rows: V.length, type2_current: V.filter(v => v[4]).length, type3_rows: byCust.size,
    type3_gold: t3(10), type3_silver: t3(50), gross_total: sum(O.map(gross)), orders_total: O.length,
    type1_total: sum(type1.map(r => r[1])), type2_total: sum(type2.map(r => r[1])), between_total: sum(between.map(r => r[1])), nodates_total: sum(nodates.map(r => r[1])),
    asof_same: JSON.stringify(asof) === JSON.stringify(type2), c17_before: c17.length, c17_after: c17after.length,
    late_stale: stale, late_fixed: 0, unstable_changed: [...r1].filter(([k, v]) => r2.get(k) !== v).length, unstable_total: r1.size, stable_changed: [...h1].filter(([k, v]) => h2.get(k) !== v).length,
    between_orders_bronze: between.find(r => r[0] === 'bronze')[2],
    c17: c17after.map(v => [v[1], v[2], v[3], v[4]]),
    type1, type2, asof, between, nodates, customer10: byCust.get(10).map(v => [key8(10, v[2]), v[1], v[2], v[3], v[4]]), early_rows: early.length
  };
}

// ---- snapshots, late data and time zones ----------------------------------------------------------------------------------------------------------------------------------
function snapshots(M) {
  const O = M.orders;
  // a balance for each store, product and day: 40 on hand before the first day, a delivery of 30 every tenth day, and a few units sold on the others
  const bal = [];
  for (let s = 1; s <= 3; s++) [['BEA', 0], ['MUG', 1], ['CAR', 2]].forEach(([sku, ix]) => { let on = 40; for (let d = 0; d < 30; d++) { on += d % 10 === 0 ? 30 : -((s + ix + d) % 4); bal.push({ s, sku, d, on }); } });
  const bea1 = bal.filter(b => b.s === 1 && b.sku === 'BEA');
  // the events of the web orders
  const web = O.filter(o => o.channel === 'web'), ev = [];
  web.forEach(o => {
    ev.push({ id: o.id, e: 'placed', t: o.placed }); ev.push({ id: o.id, e: 'paid', t: o.placed + (5 + o.id % 20) * MIN });
    if (o.id % 10 !== 0) ev.push({ id: o.id, e: 'shipped', t: o.placed + (1 + o.id % 3) * DAY });
    if (o.id % 10 !== 0 && o.id % 13 !== 0) ev.push({ id: o.id, e: 'delivered', t: o.placed + (3 + o.id % 5) * DAY });
  });
  const first = (id, e, lo, hi) => { const t = ev.filter(x => x.id === id && x.e === e && x.t >= lo && x.t < hi).map(x => x.t); return t.length ? Math.min(...t) : null; };
  const C1 = Date.UTC(2026, 1, 15), C2 = Date.UTC(2026, 2, 15), LO = -Infinity;
  const row = (id, lo, hi) => ({ id, placed: first(id, 'placed', lo, hi), paid: first(id, 'paid', lo, hi), shipped: first(id, 'shipped', lo, hi), delivered: first(id, 'delivered', lo, hi) });
  const idsIn = (lo, hi) => [...new Set(ev.filter(x => x.t >= lo && x.t < hi).map(x => x.id))].sort((a, b) => a - b);
  const load1 = idsIn(LO, C1).map(id => row(id, LO, C1));
  const count = t => [t.length, t.filter(r => r.paid !== null).length, t.filter(r => r.shipped !== null).length, t.filter(r => r.delivered !== null).length];
  const window = idsIn(C1, C2).map(id => row(id, C1, C2)), have = new Map(load1.map(r => [r.id, { ...r }])), inLoad1 = new Set(load1.map(r => r.id));
  let changed = 0;
  window.forEach(s => {
    const t = have.get(s.id);
    if (t) { const before = JSON.stringify(t); t.paid = t.paid !== null ? t.paid : s.paid; t.shipped = t.shipped !== null ? t.shipped : s.shipped; t.delivered = t.delivered !== null ? t.delivered : s.delivered; if (JSON.stringify(t) !== before) changed++; }
    else have.set(s.id, { ...s });
  });
  const after = [...have.values()], delivered = after.filter(r => r.delivered !== null);
  const hours = delivered.map(r => Math.floor(r.delivered / HOUR) - Math.floor(r.placed / HOUR));
  // a day that was loaded before some of its orders had arrived
  const day = '2026-02-10', onDay = O.filter(o => o.day === day), trueDay = sum(onDay.map(o => o.total)), firstLook = sum(onDay.filter(o => o.id % 4 !== 0).map(o => o.total));
  const tz = groups(O, o => o.tz), differs = o => o.utcDay !== o.day;
  return {
    periodic_rows: bal.length, balances: bea1.slice(0, 3).map(b => b.on), sum_30: sum(bea1.map(b => b.on)), last: bea1[29].on, avg: Math.round(sum(bea1.map(b => b.on)) / 30),
    three_stores_last: sum(bal.filter(b => b.sku === 'BEA' && b.d === 29).map(b => b.on)),
    events: ev.length, web_orders: web.length, load1: count(load1), load2: count(after), changed_in_place: changed, new_rows: after.length - load1.length, dup_keys: after.length - new Set(after.map(r => r.id)).size,
    insert_rows: load1.length + window.length, insert_dups: window.filter(s => inLoad1.has(s.id)).length,
    hours_avg: Math.round(sum(hours) / hours.length),
    day_first: firstLook, day_late_orders: onDay.filter(o => o.id % 4 === 0).length, day_after: trueDay, day_diff: trueDay - firstLook,
    tz_diff: O.filter(differs).length, tz_total: O.length,
    tz_rows: [...tz.keys()].sort().map(k => [k, tz.get(k).length, tz.get(k).filter(differs).length]),
    feb1_utc: sum(O.filter(o => o.utcDay === '2026-02-01').map(o => o.total)), feb1_local: sum(O.filter(o => o.day === '2026-02-01').map(o => o.total))
  };
}

// ---- Data Vault and one big table -----------------------------------------------------------------------------------------------------------------------------------------
function styles(M, styleSql) {
  const O = M.orders, L = lines(M), V = versions(M.log), byCust = groups(V, v => v[0]);
  // the question of the lesson asked through hubs, a link and satellites: the tier on the day of the order, one row for each order
  const tierOn = (c, day) => { const g = byCust.get(c).filter(v => v[2] <= day); return g[g.length - 1][1]; };
  const vault = tierTable(O.map(o => [o.cust === null ? 'unknown' : tierOn(o.cust, o.day), o.total]));
  const s = scd(M);
  // the shape of the two questions, counted from their text
  const sql = name => { const m = new RegExp('-- name: ' + name + '\\n([\\s\\S]*?)(?=\\n-- name: |$)').exec(styleSql); return m[1]; };
  const joins = t => (t.match(/\bJOIN\b/g) || []).length, tables = t => new Set([...t.matchAll(/(?:FROM|JOIN)\s+(\w+)/g)].map(x => x[1])).size;
  const obtCols = /CREATE TABLE obt_sales AS\nSELECT ([\s\S]*?)\nFROM fact_sales f/.exec(styleSql)[1].split(',').filter(x => x.trim()).length;
  return {
    hub_customer: new Set(M.log.map(r => r[0])).size, hub_order: O.length, link: O.filter(o => o.cust !== null).length, sat_tier: M.log.length, sat_order: O.length, sat_before: M.log.length, sat_after: M.log.length + 1,
    same_answer: JSON.stringify(vault) === JSON.stringify(s.type2), vault_tables: tables(sql('vault_by_tier')), vault_joins: joins(sql('vault_by_tier')), star_tables: tables(sql('star_by_tier')), star_joins: joins(sql('star_by_tier')),
    obt_rows: L.length, obt_cols: obtCols, fact_cols: 10, region_text_obt: L.length, region_text_dim: STORES.length,
    rename_dim: STORES.filter(x => x[2] === 'Central').length, rename_obt: L.filter(x => x.o.region === 'Central').length, name_dim: 1, name_obt: L.filter(x => x.o.cust === 7).length,
    vault: vault
  };
}

// ---- the tests of a model -----------------------------------------------------------------------------------------------------------------------------------------------
const NAMES = ['grain', 'null_keys', 'orphan_store', 'orphan_product', 'orphan_customer', 'orphan_date', 'reconcile_rows', 'reconcile_gross', 'net_adds_up', 'one_current', 'overlap', 'gap'];
// a model for the tests to look at: the fact rows, the keys of the four dimensions, and the type 2 customer dimension. A case changes it, and each test counts its bad rows.
function testModel(M) {
  const dates = new Set(); for (let t = ms('2026-01-01'); t <= ms('2026-04-10'); t += DAY) dates.add(+dayOf(t).replace(/-/g, ''));
  return {
    fact: factRows(M).map(f => ({ ...f })), store: new Set(STORES.map(s => s[0])), product: new Set(PRODUCTS.map((p, i) => i + 1)), customer: new Set([0, ...new Set(M.log.map(r => r[0]))]), date: dates,
    cust2: versions(M.log).map(v => ({ key: key8(v[0], v[2]), c: v[0], from: v[2], to: v[3], cur: v[4] })), sourceLines: lines(M).length, sourceGross: sum(lines(M).map(x => x.l.amt))
  };
}
function runTests(T) {
  const bad = {}, F = T.fact;
  const g = groups(F, f => f.order + '|' + f.line);
  bad.grain = [...g.values()].filter(x => x.length > 1).length;
  bad.null_keys = F.filter(f => [f.date_key, f.store_key, f.product_key, f.customer_key].some(k => k === null)).length;
  bad.orphan_store = F.filter(f => !T.store.has(f.store_key)).length; bad.orphan_product = F.filter(f => !T.product.has(f.product_key)).length;
  bad.orphan_customer = F.filter(f => !T.customer.has(f.customer_key)).length; bad.orphan_date = F.filter(f => !T.date.has(f.date_key)).length;
  bad.reconcile_rows = F.length !== T.sourceLines ? 1 : 0; bad.reconcile_gross = sum(F.map(f => f.gross)) !== T.sourceGross ? 1 : 0;
  bad.net_adds_up = F.filter(f => f.gross - f.discount !== f.net).length;
  bad.one_current = [...groups(T.cust2, v => v.c).values()].filter(x => x.filter(v => v.cur).length !== 1).length;
  bad.overlap = 0; groups(T.cust2, v => v.c).forEach(x => x.forEach(a => x.forEach(b => { if (a.key < b.key && a.from < b.to && b.from < a.to) bad.overlap++; })));
  bad.gap = 0; groups(T.cust2, v => v.c).forEach(x => { const s = [...x].sort((a, b) => cmp(a.from, b.from)); s.forEach((a, i) => { if (i + 1 < s.length && s[i + 1].from !== a.to) bad.gap++; }); });
  const failed = NAMES.filter(n => bad[n] > 0);
  return failed.length ? failed.length + ' of ' + NAMES.length + ' tests fail: ' + failed.map(n => n + ' (' + bad[n] + ' bad row' + (bad[n] === 1 ? '' : 's') + ')').join(', ') : 'all ' + NAMES.length + ' tests pass, 0 bad rows';
}
function tests(M) {
  const rows = [], add = (name, change) => { const T = testModel(M); if (change) change(T); rows.push([name, runTests(T)]); return T; };
  add('the model as built');
  const dbl = add('double load of orders 1 to 100', T => { T.fact = T.fact.concat(T.fact.filter(f => f.order <= 100).map(f => ({ ...f }))); });
  const base = testModel(M);
  const inner = (T) => sum(T.fact.filter(f => T.product.has(f.product_key)).map(f => f.gross)), left = (T) => sum(T.fact.map(f => f.gross));
  let gone; add('the gift card row is deleted from dim_product', T => { T.product.delete(4); gone = T; });
  const lostRows = factRows(M).filter(f => f.order % 100 === 0).length;
  add('the store key is lost in ' + lostRows + ' rows', T => { T.fact.forEach(f => { if (f.order % 100 === 0) { f.store_key = null; } }); });
  add('a second current version is inserted for customer 5', T => { T.cust2.push({ key: 'dup00005', c: 5, from: '2026-02-15', to: END, cur: true }); });
  add('the load stops at order 1900', T => { T.fact = T.fact.filter(f => f.order <= 1900); });
  return { rows, tests: NAMES.length, double_rows: dbl.fact.length - base.fact.length, double_cents: sum(dbl.fact.map(f => f.gross)) - sum(base.fact.map(f => f.gross)), inner: inner(gone), left: left(gone), source: base.sourceGross, lost_rows: lostRows,
    no_pk_rows: 2, no_pk_found: 1 };
}

// ---- the coding round -----------------------------------------------------------------------------------------------------------------------------------------------------------
// what the dimension must be, worked out from the log: sort by day, drop a repeat of a day, drop a row that keeps the tier, end each version where the next one starts
function expectedDim(log) {
  const out = new Set(), seen = [...new Set(log.map(r => r.join('|')))].map(s => { const p = s.split('|'); return [+p[0], p[1], p[2]]; });
  groups(seen.sort((a, b) => a[0] - b[0] || cmp(a[2], b[2])), r => r[0]).forEach((rows, c) => {
    const kept = rows.filter((r, i) => i === 0 || r[1] !== rows[i - 1][1]);
    kept.forEach((r, i) => out.add([c, r[1], r[2], i + 1 < kept.length ? kept[i + 1][2] : END, i + 1 === kept.length].join('|')));
  });
  return out;
}
// the problems of a dimension, as the checker of the course words them
function problems(dim, log) {
  const got = new Set(dim.map(r => r.join('|'))), want = expectedDim(log), out = [], cur = new Map();
  if (dim.length !== got.size) out.push('repeated rows: ' + (dim.length - got.size));
  dim.forEach(r => { if (r[4]) cur.set(r[0], (cur.get(r[0]) || 0) + 1); });
  const custs = new Set(dim.map(r => r[0])), many = [...cur].filter(([, n]) => n !== 1).map(([c]) => c);
  if (many.length || cur.size !== custs.size || [...cur.keys()].some(c => !custs.has(c))) out.push('customers without exactly one current version: ' + new Set([...many, ...[...custs].filter(c => !cur.has(c))]).size);
  const extra = [...got].filter(x => !want.has(x)).length, absent = [...want].filter(x => !got.has(x)).length;
  if (extra || absent) out.push('versions wrong or missing: ' + (extra + absent) + ' (' + extra + ' extra, ' + absent + ' absent)');
  return out;
}
const toDim = V => V.map(v => [v[0], v[1], v[2], v[3], v[4]]);
// the solution of the lesson in JavaScript: close the current version of each customer whose tier changes, and insert the new one
function applyBatch(dim, batch) {
  const cur = new Map(dim.filter(r => r[4]).map(r => [r[0], r])), seen = new Set(), changes = [];
  batch.forEach(r => { const k = r.join('|'); if (seen.has(k)) return; seen.add(k); const d = cur.get(r[0]); if (d && r[1] !== d[1] && r[2] > d[2]) changes.push(r); });
  const close = new Map(); changes.forEach(c => { if (!close.has(c[0])) close.set(c[0], c[2]); });
  const next = dim.map(r => (r[4] && close.has(r[0]) ? [r[0], r[1], r[2], close.get(r[0]), false] : r));
  changes.forEach(c => next.push([c[0], c[1], c[2], END, true]));
  return { dim: next, added: changes.length };
}
function challenge(M) {
  const BATCH = [[11, 'silver', '2026-04-01'], [11, 'silver', '2026-04-01'], [20, 'gold', '2026-04-02'], [31, 'silver', '2026-04-03'], [40, 'silver', '2026-04-04']];
  const TWO = [[51, 'silver', '2026-04-05'], [51, 'gold', '2026-04-09']];
  const built = toDim(versions(M.log)), checks = [];
  const withBatch = M.log.concat(BATCH);
  checks.push(['check after the build', problems(built, M.log)]);
  const a1 = applyBatch(built, BATCH);
  checks.push(['check after the batch', problems(a1.dim, withBatch)]);
  const a2 = applyBatch(a1.dim, BATCH);
  checks.push(['check after the second run', problems(a2.dim, withBatch)]);
  const two = applyBatch(built, TWO);
  checks.push(['check after close and insert on two changes', problems(two.dim, M.log.concat(TWO)).slice(0, 1)]);
  const rebuilt = toDim(versions(expectedDimLog(M.log.concat(TWO)))), mine = rebuilt.filter(r => r[0] === 51);
  checks.push(['check after the rebuild', problems(rebuilt, M.log.concat(TWO))]);
  checks.push(['check after the rebuild runs twice', problems(rebuilt, M.log.concat(TWO))]);
  const controls = [];
  const broken = (label, f) => { const d = a1.dim.map(r => r.slice()); controls.push([label, problems(f(d) || d, withBatch)]); };
  broken('the old version is not closed', d => { d.forEach(r => { if (r[0] === 11) { r[3] = END; r[4] = true; } }); });
  broken('the end date is the day before the next version', d => { d.forEach(r => { if (r[3] < END) r[3] = iso(ms(r[3]) - DAY).slice(0, 10); }); });
  broken('a change that keeps the tier makes a version', d => { d.push([20, 'gold', '2026-04-02', END, true]); });
  broken('the second run inserts the batch again', d => { d.push([31, 'silver', '2026-04-03', END, true]); });
  return {
    build_versions: built.length, build_current: built.filter(r => r[4]).length, customers: new Set(built.map(r => r[0])).size, batch_rows: BATCH.length, apply_from: built.length, apply_to: a1.dim.length,
    apply_current: a1.dim.filter(r => r[4]).length, again_versions: a2.dim.length, again_added: a2.dim.length - a1.dim.length, two_current: two.dim.filter(r => r[0] === 51 && r[4]).length,
    rebuild_versions: mine.length, rebuild_current: mine.filter(r => r[4]).length,
    checks: checks.map(c => [c[0], c[1].length ? 'fail (' + c[1].join('; ') + ')' : 'pass']), controls: controls.map(c => [c[0], c[1].length ? 'fail (' + c[1].join('; ') + ')' : 'the checker finds nothing'])
  };
}
// the log with the changes of a batch added, without a day that repeats and without a row that keeps the tier: the rebuild of the lesson
function expectedDimLog(log) { return [...expectedDim(log)].map(s => { const p = s.split('|'); return [+p[0], p[1], p[2]]; }); }

module.exports = { build, intlMismatches, grain, star, fanout, scd, snapshots, styles, tests, challenge, versions, key8, tierTable, PRODUCTS, STORES, PROMOS };
