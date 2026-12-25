# ---- tests
from datetime import datetime, timezone


def utc(*texts):
    return [datetime.fromisoformat(t).replace(tzinfo=timezone.utc) for t in texts]


def days(value):
    """the days as texts, in the order of the answer"""
    return [(str(day)[:10], n) for day, n in value.items()] if isinstance(value, dict) else value


times = utc('2026-03-28 23:30', '2026-03-29 00:30', '2026-03-29 22:59', '2026-03-29 23:01')
case('the four orders of this page, in London', "orders_per_local_day(times, 'Europe/London')", lambda: days(you.orders_per_local_day(times, 'Europe/London')), [('2026-03-28', 1), ('2026-03-29', 2), ('2026-03-30', 1)], page=True, data={'times': times},
     why='On 29 March 2026 the clocks in London go one hour ahead. The order at 23:01 UTC is 00:01 on the 30th there.')
case('the same orders, in Singapore', "orders_per_local_day(times, 'Asia/Singapore')", lambda: days(you.orders_per_local_day(times, 'Asia/Singapore')), [('2026-03-29', 2), ('2026-03-30', 2)], page=True,
     why='23:30 UTC on the 28th is 07:30 on the 29th in Singapore.')
case('the hours of three days in London', "[hours_in_local_day(d, 'Europe/London') for d in ('2026-03-28', '2026-03-29', '2026-10-25')]", lambda: [you.hours_in_local_day(d, 'Europe/London') for d in ('2026-03-28', '2026-03-29', '2026-10-25')], [24, 23, 25], page=True,
     why='The day on which the clocks go ahead has 23 hours, and the day on which they go back has 25. Turn both midnights into UTC before you subtract.')
mixed = utc('2026-03-30 10:00', '2026-03-28 09:00', '2026-03-29 12:00', '2026-03-28 10:00')
case('orders that arrive in no order', "orders_per_local_day(mixed, 'Europe/London')", lambda: days(you.orders_per_local_day(mixed, 'Europe/London')), [('2026-03-28', 2), ('2026-03-29', 1), ('2026-03-30', 1)],
     why='The task asks for the days in date order.', data={'mixed': [str(t)[:16] + ' UTC' for t in mixed]})
case('New York changes its clocks on other days', "[hours_in_local_day(d, 'America/New_York') for d in ('2026-03-08', '2026-03-29', '2026-11-01')]", lambda: [you.hours_in_local_day(d, 'America/New_York') for d in ('2026-03-08', '2026-03-29', '2026-11-01')], [23, 24, 25],
     why='The rule belongs to the zone. In 2026 New York changes on 8 March and on 1 November.')
night = utc('2026-05-01 18:29', '2026-05-01 18:30')
case('a zone with half an hour', "orders_per_local_day(night, 'Asia/Kolkata')", lambda: days(you.orders_per_local_day(night, 'Asia/Kolkata')), [('2026-05-01', 1), ('2026-05-02', 1)],
     why='India is 5 hours and 30 minutes ahead of UTC, so the new day starts at 18:30 UTC.', data={'night': [str(t)[:16] + ' UTC' for t in night]})
# ---- right: Convert to the zone, and subtract the midnights in UTC
# ---- wrong: Subtract the two midnights as they are
from collections import Counter
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def orders_per_local_day(utc_times, zone):
    tz = ZoneInfo(zone)
    return dict(sorted(Counter(t.astimezone(tz).date().isoformat() for t in utc_times).items()))


def hours_in_local_day(day, zone):
    start = datetime.fromisoformat(day).replace(tzinfo=ZoneInfo(zone))
    end = start + timedelta(days=1)
    return (end - start).total_seconds() / 3600
# ---- wrong: Count the days as they come
from collections import Counter
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def orders_per_local_day(utc_times, zone):
    tz = ZoneInfo(zone)
    return dict(Counter(t.astimezone(tz).date().isoformat() for t in utc_times))


def hours_in_local_day(day, zone):
    tz = ZoneInfo(zone)
    start = datetime.fromisoformat(day).replace(tzinfo=tz)
    end = start + timedelta(days=1)
    return (end.astimezone(timezone.utc) - start.astimezone(timezone.utc)).total_seconds() / 3600
# ---- mutant: counts the days in UTC
t.astimezone(tz).date()
# =>
t.date()
