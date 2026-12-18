"""Run the six assets of the nightly job once and print the event log."""
import os

import dgenv
import dg_assets
import dagster as dg

inst = dgenv.instance()
result = dg.materialize(dg_assets.ASSETS + dg_assets.CHECKS, instance=inst,
                        resources={'warehouse': dg_assets.Warehouse()},
                        run_config=dgenv.QUIET)
run = result.dagster_run
print('run %s' % run.status.value)
dgenv.show(inst, run.run_id)
print()
for key in ['raw_orders', 'raw_stores', 'clean_orders', 'store_dim',
            'daily_revenue', 'revenue_report']:
    path = os.path.join(dgenv.HOME, 'storage', key)
    print('storage/%-15s %d bytes' % (key, os.path.getsize(path)))
print()
print('revenue_report:', result.output_for_node('revenue_report'))
