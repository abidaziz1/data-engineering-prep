"""The nightly orders job as a Prefect flow."""
from prefect import flow, task

import core
import shop
import warehouse


@task(retries=2, retry_delay_seconds=0, task_run_name='fetch-{day}')
def fetch(day):
    return shop.fetch(day)


@task(task_run_name='clean-{day}')
def clean(rows, day):
    return core.clean(rows)


@task(task_run_name='load-{day}')
def load(rows, day):
    con = warehouse.connect()
    warehouse.replace_day(con, day, rows)
    rev = core.revenue(rows)
    warehouse.save_revenue(con, day, rev['orders'], rev['cents'])
    return rev


@flow(name='nightly-orders', flow_run_name='nightly-{day}')
def nightly(day: str):
    rows = fetch(day)
    kept, dropped = clean(rows, day)
    rev = load(kept, day)
    return {'day': day, 'orders': rev['orders'], 'cents': rev['cents'],
            **dropped}
