# ---- tests
def want(average, peak, a_day, kept):
    return {'average_per_s': average, 'peak_per_s': peak, 'bytes_per_day': a_day, 'bytes_kept': kept}


def ask(label, args, expected, why, page=False):
    case(label, 'size_it(%s)' % ', '.join(format(a, ',').replace(',', '_') if isinstance(a, int) and a >= 10000 else repr(a) for a in args), lambda: you.size_it(*args), expected, why=why, page=page)


ask('today', (596_545, 4.8, 37.4, 395), want(6.9, 33.1, 22_310_783, 8_812_759_285), 'The average is the events of a day over 86,400 seconds. Round at the end.', page=True)
ask('year 3', (29_827_250, 4.8, 37.4, 395), want(345.2, 1657.1, 1_115_539_150, 440_637_964_250),
    'Multiply the peak from the average before you round it. 345.2 times 4.8 is not 345.22 times 4.8.', page=True)
ask('a million events, 10 times at the peak', (1_000_000, 10, 1200, 7), want(11.6, 115.7, 1_200_000_000, 8_400_000_000),
    'Use the numbers that the function gets. Here the peak factor is 10, an event is 1,200 bytes and you keep 7 days.')
ask('one event a second', (86_400, 2, 100, 1), want(1.0, 2.0, 8_640_000, 8_640_000), '86,400 events a day is one a second.')
ask('a store that keeps a month', (10_000_000, 3, 500, 30), want(115.7, 347.2, 5_000_000_000, 150_000_000_000),
    'Every argument counts: the peak factor, the bytes and the days.')
# ---- right: Work out the average, then scale it, and round at the end
# ---- wrong: Round the average, then multiply it by the peak factor
def size_it(events_per_day, peak_times, bytes_per_event, keep_days):
    average = round(events_per_day / 86_400, 1)
    bytes_per_day = events_per_day * bytes_per_event
    return {
        'average_per_s': average,
        'peak_per_s': round(average * peak_times, 1),
        'bytes_per_day': round(bytes_per_day),
        'bytes_kept': round(bytes_per_day * keep_days),
    }
# ---- wrong: Write the numbers of this page into the function
def size_it(events_per_day, peak_times, bytes_per_event, keep_days):
    average = events_per_day / 86_400
    bytes_per_day = events_per_day * 37.4
    return {
        'average_per_s': round(average, 1),
        'peak_per_s': round(average * 4.8, 1),
        'bytes_per_day': round(bytes_per_day),
        'bytes_kept': round(bytes_per_day * 395),
    }
# ---- mutant: rounds the average to a whole number
'average_per_s': round(average, 1)
# =>
'average_per_s': round(average)
