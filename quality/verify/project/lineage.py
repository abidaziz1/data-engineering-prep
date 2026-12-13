"""Mission 4: lineage and metadata. Six SQL models run on the Brewline feed. sqlglot reads them and says, for each output column, which columns it comes from.
The edges go into a table, a recursive query walks them in both directions, and one run of a model is written as an OpenLineage event. Nothing leaves this computer."""
import json
import pathlib

import sqlglot
from sqlglot import exp
from sqlglot.lineage import lineage
from openlineage.client.event_v2 import InputDataset, Job, OutputDataset, Run, RunEvent, RunState
from openlineage.client.facet_v2 import column_lineage_dataset, job_type_job, schema_dataset
from openlineage.client.serde import Serde

from brewfeed import build

HERE = pathlib.Path(__file__).resolve().parent
con = build()

# ---- run the models in order ---------------------------------------------------------------------------------------------------------------------------
models = {}
for f in sorted((HERE / 'models').glob('*.sql')):
    sql = f.read_text()
    name = f.stem.split('_', 1)[1]
    con.execute(sql)
    models[name] = sqlglot.parse_one(sql, dialect='duckdb').expression          # the SELECT inside CREATE TABLE ... AS
print('models: ran %d in order | %s' % (len(models), ', '.join('%s %d rows' % (m, con.execute('SELECT count(*) FROM %s' % m).fetchone()[0]) for m in models)))

# ---- tables and columns: what each model reads -------------------------------------------------------------------------------------------------------------
columns = lambda t: {r[0]: r[1] for r in con.execute('DESCRIBE %s' % t).fetchall()}
schema = {t: columns(t) for t in ['raw_orders', 'raw_payments', 'stores'] + list(models)}
table_edges, col_edges = [], []
for dst, select in models.items():
    for src in sorted({t.name for t in select.find_all(exp.Table)}):
        table_edges.append((src, dst))
        print('edge: %s <- %s' % (dst, src))
    for out in select.named_selects:
        node = lineage(out, select.sql(dialect='duckdb'), schema=schema, dialect='duckdb')
        seen = set()
        stack = [node]
        while stack:
            n = stack.pop()
            if not n.downstream and isinstance(n.source, exp.Table):             # a leaf is a column of a real table
                seen.add((n.source.name, n.name.split('.')[-1]))
            stack.extend(n.downstream)
        for sc in sorted(c for c in seen if c[1] != '*'):
            col_edges.append((sc[0], sc[1], dst, out))
            print('column: %s.%s <- %s.%s' % (dst, out, sc[0], sc[1]))
print('lineage: %d table edges, %d column edges' % (len(table_edges), len(col_edges)))

# ---- walk the edges with a recursive query, in both directions ---------------------------------------------------------------------------------------------
con.execute('CREATE TABLE col_edges (src_table VARCHAR, src_col VARCHAR, dst_table VARCHAR, dst_col VARCHAR)')
con.executemany('INSERT INTO col_edges VALUES (?, ?, ?, ?)', col_edges)
DOWN = """WITH RECURSIVE walk(tbl, col, depth) AS (
    SELECT '%s', '%s', 0
    UNION ALL
    SELECT e.dst_table, e.dst_col, w.depth + 1 FROM walk w JOIN col_edges e ON e.src_table = w.tbl AND e.src_col = w.col
) SELECT tbl, col, min(depth) FROM walk WHERE depth > 0 GROUP BY 1, 2 ORDER BY 3, 1, 2"""
UP = """WITH RECURSIVE walk(tbl, col, depth) AS (
    SELECT '%s', '%s', 0
    UNION ALL
    SELECT e.src_table, e.src_col, w.depth + 1 FROM walk w JOIN col_edges e ON e.dst_table = w.tbl AND e.dst_col = w.col
) SELECT tbl, col, min(depth) FROM walk WHERE depth > 0 GROUP BY 1, 2 ORDER BY 3, 1, 2"""


def bfs(start, forward=True):
    """The same walk in plain Python, to check the query."""
    out, frontier, depth = {}, {start}, 0
    while frontier:
        depth += 1
        nxt = set()
        for tbl, col in frontier:
            for a, b, c, d in col_edges:
                if forward and (a, b) == (tbl, col):
                    nxt.add((c, d))
                if not forward and (c, d) == (tbl, col):
                    nxt.add((a, b))
        frontier = {x for x in nxt if x not in out}
        out.update({x: depth for x in frontier})
    return out


def table_reach(src):
    """What a tool that knows only tables would say: everything that is downstream of the table."""
    out, frontier = set(), {src}
    while frontier:
        frontier = {d for s, d in table_edges if s in frontier} - out
        out |= frontier
    return out


for col in ('amount_cents', 'customer_id', 'email', 'channel'):
    rows = con.execute(DOWN % ('raw_orders', col)).fetchall()
    assert {(t, c): d for t, c, d in rows} == bfs(('raw_orders', col))
    print('impact: raw_orders.%s | tables a table-level tool would warn about %d | columns that really use it %d | in %d tables' % (col, len(table_reach('raw_orders')), len(rows), len({r[0] for r in rows})))
    for t, c, d in rows:
        print('reach: raw_orders.%s | %d hop%s | %s.%s' % (col, d, '' if d == 1 else 's', t, c))
for col in ('avg_order_cents', 'lifetime_cents'):
    target = 'store_scorecard' if col == 'avg_order_cents' else 'customer_ltv'
    rows = con.execute(UP % (target, col)).fetchall()
    assert {(t, c): d for t, c, d in rows} == bfs((target, col), forward=False)
    print('root: %s.%s comes from %s' % (target, col, ', '.join('%s.%s' % (t, c) for t, c, d in rows if t.startswith('raw_') or t == 'stores')))
print('walk: the recursive query and a walk in Python found the same columns: True')

# ---- who to tell: the owners and the dashboards that sit on the tables -------------------------------------------------------------------------------------------
OWNERS = {'raw_orders': 'orders-team', 'raw_payments': 'payments-team', 'stg_orders': 'data-platform', 'stg_payments': 'data-platform', 'fct_orders': 'analytics',
          'daily_sales': 'analytics', 'store_scorecard': 'finance-analytics', 'customer_ltv': 'marketing-analytics'}
USED_BY = {'store_scorecard': 'the revenue dashboard', 'customer_ltv': 'the weekly marketing email'}
hit = sorted({r[0] for r in con.execute(DOWN % ('raw_orders', 'amount_cents')).fetchall()})
print('notify: if raw_orders.amount_cents changes: %s' % '; '.join('%s (%s)' % (OWNERS[t], USED_BY.get(t, t)) for t in hit))

# ---- one run of one model, as an OpenLineage event ---------------------------------------------------------------------------------------------------------------------
NS = 'duckdb://brewline'
ins = [InputDataset(namespace=NS, name='fct_orders', facets={'schema': schema_dataset.SchemaDatasetFacet(fields=[schema_dataset.SchemaDatasetFacetFields(name=c, type=t) for c, t in schema['fct_orders'].items()])})]
fields = {}
for a, b, c, d in col_edges:
    if c == 'daily_sales':
        fields.setdefault(d, []).append(column_lineage_dataset.InputField(namespace=NS, name=a, field=b))
facet = column_lineage_dataset.ColumnLineageDatasetFacet(fields={k: column_lineage_dataset.Fields(inputFields=v, transformationType='AGGREGATION' if k in ('orders', 'revenue_cents') else 'IDENTITY', transformationDescription='') for k, v in fields.items()})
outs = [OutputDataset(namespace=NS, name='daily_sales', facets={'schema': schema_dataset.SchemaDatasetFacet(fields=[schema_dataset.SchemaDatasetFacetFields(name=c, type=t) for c, t in schema['daily_sales'].items()]), 'columnLineage': facet})]
event = RunEvent(eventType=RunState.COMPLETE, eventTime='2026-04-01T06:30:00+00:00', run=Run(runId='0192a000-0000-7000-8000-000000000001'),
                 job=Job(namespace='brewline', name='daily_sales', facets={'jobType': job_type_job.JobTypeJobFacet(processingType='BATCH', integration='DUCKDB', jobType='QUERY')}),
                 inputs=ins, outputs=outs, producer='https://brewline.example/quality-course')


def trim(x):
    if isinstance(x, dict):
        out = {k: trim(v) for k, v in x.items() if k not in ('_producer', '_schemaURL', 'schemaURL', 'inputFacets', 'outputFacets', 'schema')}
        return {k: v for k, v in out.items() if v not in ([], {}, '')}
    return [trim(i) for i in x] if isinstance(x, list) else x


doc = trim(json.loads(Serde.to_json(event)))
full = len(json.dumps(json.loads(Serde.to_json(event)), indent=2, sort_keys=True).split('\n'))
print('openlineage: the event that says the job daily_sales finished. The full event has %d lines; the fields _producer, _schemaURL, the schema facets and the empty fields are left out here' % full)
print(json.dumps(doc, indent=2, sort_keys=True))
print('openlineage: eventType %s, %d input, %d output, %d output columns with lineage (orders is count(*), it reads no column)' % (doc['eventType'], len(doc['inputs']), len(doc['outputs']), len(doc['outputs'][0]['facets']['columnLineage']['fields'])))
