"""Which assets run when you select one? Every asset, four ways, on an
instance that is empty and on one that already ran the whole graph."""
import dgenv
import dg_assets
import dagster as dg

ALL = dg_assets.ASSETS + dg_assets.CHECKS
NAMES = ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim',
         'daily_revenue', 'revenue_report']
SYNTAX = {'only': '%s', 'downstream': '%s*', 'upstream': '*%s',
          'both': '*%s*'}


def ran(result):
    seen = []
    for e in result.all_events:
        if e.event_type_value == 'ASSET_MATERIALIZATION':
            seen.append(e.event_specific_data.materialization.asset_key
                        .to_user_string())
    return seen


def run(name, selection, warm):
    inst = dgenv.new_instance(name)
    res = {'warehouse': dg_assets.Warehouse()}
    if warm:
        dg.materialize(ALL, instance=inst, resources=res,
                       run_config=dgenv.QUIET)
    return dg.materialize(ALL, instance=inst, resources=res,
                          selection=selection, run_config=dgenv.QUIET,
                          raise_on_error=False)


n = 0
for warm in (False, True):
    for asset in NAMES:
        for op, pattern in SYNTAX.items():
            n += 1
            sel = pattern % asset
            r = run('i%02d' % n, sel, warm)
            err = ''
            if not r.success:
                fails = [e for e in r.all_events
                         if e.event_type_value == 'STEP_FAILURE']
                err = fails[0].event_specific_data.error.cls_name
            print('select: %s | %s | %s | %s | %s | %s' % (
                'warm' if warm else 'empty', sel,
                'SUCCESS' if r.success else 'FAILURE',
                ','.join(ran(r)) or '-', err or '-', op))
