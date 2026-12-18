"""The same assets with one partition for each day, a schedule and two
sensors for the partner files."""
import json
import os

import dagster as dg

import core
import shop
import warehouse

daily = dg.DailyPartitionsDefinition(start_date='2026-03-01',
                                     end_date='2026-03-08')


class Warehouse(dg.ConfigurableResource):
    path: str = 'warehouse.db'

    def connect(self):
        return warehouse.connect(self.path)


@dg.asset(partitions_def=daily, group_name='orders',
          retry_policy=dg.RetryPolicy(max_retries=2))
def raw_orders(context: dg.AssetExecutionContext):
    return shop.fetch(context.partition_key)


@dg.asset(partitions_def=daily, group_name='orders')
def clean_orders(context: dg.AssetExecutionContext, raw_orders):
    kept, dropped = core.clean(raw_orders)
    context.add_output_metadata({'rows': len(kept), **dropped})
    return kept


@dg.asset(partitions_def=daily, group_name='orders')
def daily_revenue(context: dg.AssetExecutionContext, clean_orders,
                  warehouse: Warehouse):
    day = context.partition_key
    rev = core.revenue(clean_orders)
    con = warehouse.connect()
    con.execute('DELETE FROM daily_revenue WHERE day = ?', (day,))
    con.execute('INSERT INTO daily_revenue VALUES (?, ?, ?)',
                (day, rev['orders'], rev['cents']))
    context.add_output_metadata(rev['by_store'] | {'cents': rev['cents']})
    return rev['cents']


nightly = dg.define_asset_job(
    'nightly', selection=[raw_orders, clean_orders, daily_revenue])
nightly_schedule = dg.build_schedule_from_partitioned_job(
    nightly, hour_of_day=2, minute_of_hour=0)

INBOX = 'inbox'


def day_of(name):
    """orders_2026-03-04.json is the file for 2026-03-04."""
    return name[len('orders_'):-len('.json')]


def request(name):
    """One run for one file. The file name is the run key."""
    return dg.RunRequest(run_key=name, partition_key=day_of(name))


@dg.sensor(job=nightly, minimum_interval_seconds=30)
def partner_files(context: dg.SensorEvaluationContext):
    """The first version: the cursor is the highest file name seen."""
    last = context.cursor or ''
    names = sorted(n for n in os.listdir(INBOX) if n > last)
    if not names:
        return dg.SkipReason('no file after ' + (last or 'the start'))
    context.update_cursor(names[-1])
    return [request(n) for n in names]


@dg.sensor(job=nightly, minimum_interval_seconds=30)
def partner_files_fixed(context: dg.SensorEvaluationContext):
    """The second version: the cursor is the list of files already seen."""
    seen = set(json.loads(context.cursor or '[]'))
    names = sorted(n for n in os.listdir(INBOX) if n not in seen)
    if not names:
        return dg.SkipReason('every file in the inbox was seen')
    context.update_cursor(json.dumps(sorted(seen | set(names))))
    return [request(n) for n in names]


defs = dg.Definitions(
    assets=[raw_orders, clean_orders, daily_revenue], jobs=[nightly],
    schedules=[nightly_schedule],
    sensors=[partner_files, partner_files_fixed],
    resources={'warehouse': Warehouse()})
