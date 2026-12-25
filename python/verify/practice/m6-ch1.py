# ---- tests
case('text that ends in Z', "to_utc('2026-03-14T08:15:00Z', 'Asia/Singapore')", lambda: you.to_utc('2026-03-14T08:15:00Z', 'Asia/Singapore'), '2026-03-14T08:15:00Z', page=True,
     why='This one is in UTC already. The answer ends in `Z`, and not in `+00:00`.')
case('text with an offset', "to_utc('2026-03-14T16:15:00+08:00', 'Asia/Singapore')", lambda: you.to_utc('2026-03-14T16:15:00+08:00', 'Asia/Singapore'), '2026-03-14T08:15:00Z', page=True,
     why='16:15 with the offset +08:00 is 08:15 in UTC.')
case('text with no offset', "to_utc('2026-03-14 16:15:00', 'Asia/Singapore')", lambda: you.to_utc('2026-03-14 16:15:00', 'Asia/Singapore'), '2026-03-14T08:15:00Z', page=True,
     why='This is the clock on the wall of the store. Attach the zone of the store with `replace(tzinfo=ZoneInfo(default_zone))`, and convert after that.')
case('seconds since 1970', "to_utc(1773476100, 'Asia/Singapore')", lambda: you.to_utc(1773476100, 'Asia/Singapore'), '2026-03-14T08:15:00Z', page=True,
     why='A number has no zone. It always counts from 1970-01-01 in UTC.')
case('London in summer', "to_utc('2026-07-01 12:00:00', 'Europe/London')", lambda: you.to_utc('2026-07-01 12:00:00', 'Europe/London'), '2026-07-01T11:00:00Z',
     why='In summer the clocks in London are one hour before UTC. The zone knows that, and a fixed number of hours does not.')
case('New York in winter and in summer', "[to_utc(t, 'America/New_York') for t in ('2026-01-15 09:00:00', '2026-07-15 09:00:00')]", lambda: [you.to_utc(t, 'America/New_York') for t in ('2026-01-15 09:00:00', '2026-07-15 09:00:00')],
     ['2026-01-15T14:00:00Z', '2026-07-15T13:00:00Z'], why='The same clock time is 5 hours behind UTC in January and 4 hours in July.')
case('the number 0', "to_utc(0, 'Europe/London')", lambda: you.to_utc(0, 'Europe/London'), '1970-01-01T00:00:00Z', why='0 is a time like any other number. A test such as `if value:` throws it away.')
# ---- right: Attach the zone only when the text has none
# ---- wrong: Convert every text, with or without an offset
from datetime import datetime, timezone


def to_utc(value, default_zone):
    if isinstance(value, (int, float)):
        d = datetime.fromtimestamp(value, timezone.utc)
    else:
        d = datetime.fromisoformat(value)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
# ---- wrong: Keep a small table of offsets
from datetime import datetime, timedelta, timezone

OFFSETS = {"Asia/Singapore": 8, "Europe/London": 0, "America/New_York": -5}


def to_utc(value, default_zone):
    if isinstance(value, (int, float)):
        d = datetime.fromtimestamp(value, timezone.utc)
    else:
        d = datetime.fromisoformat(value)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone(timedelta(hours=OFFSETS[default_zone])))
    return d.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
# ---- mutant: leaves +00:00
.replace("+00:00", "Z")
# =>

# ---- mutant: gives every text the zone of the store
        if d.tzinfo is None:
            d = d.replace(
# =>
        if True:
            d = d.replace(
# ---- mutant: reads seconds in the zone of the store
datetime.fromtimestamp(value, timezone.utc)
# =>
datetime.fromtimestamp(value, ZoneInfo(default_zone)).replace(tzinfo=timezone.utc)
# ---- mutant: throws the number 0 away
    if isinstance(value, (int, float)):
# =>
    if value and isinstance(value, (int, float)):
