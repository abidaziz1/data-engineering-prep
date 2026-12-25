# ---- tests
ROOT = '/blobServices/default/containers/'


def split(subject):
    got = you.split_subject(subject)
    return tuple(got) if isinstance(got, list) else got


def ask(label, tail, want, why, page=False):
    subject = ROOT + tail
    case(label, 'split_subject(' + repr(subject) + ')', lambda: split(subject), want, why=why, page=page)


ask('a blob in a date folder', 'raw/blobs/orders/dt=2026-03-14/orders-0001.json', ('raw', 'orders/dt=2026-03-14/orders-0001.json'),
    'The blob name is everything after `/blobs/`, with its folders.', page=True)
ask('a blob at the top of the container', 'raw/blobs/orders-0001.json', ('raw', 'orders-0001.json'),
    'This subject has no folder. The name is the file alone.', page=True)
ask('a container with a longer name', 'rawrun/blobs/orders/dt=2026-03-14/orders-0001.json', ('rawrun', 'orders/dt=2026-03-14/orders-0001.json'),
    'Take the container name from the path. Do not cut a fixed number of characters.', page=True)
ask('a folder named blobs inside the name', 'lake/blobs/exports/blobs/a.json', ('lake', 'exports/blobs/a.json'),
    'A blob name can hold `/blobs/` again. Split at the first one.')
ask('a folder named containers inside the name', 'raw/blobs/containers/x.json', ('raw', 'containers/x.json'),
    'Find the container by its place at the start of the subject. The word `containers` can come again later.')
# ---- right: Split at the first /blobs/, then take the last part of the left side
# ---- wrong: Cut the path at every slash
def split_subject(subject):
    parts = subject.split("/")
    return parts[4], parts[-1]
# ---- wrong: Split at every /blobs/ and keep the last piece
def split_subject(subject):
    pieces = subject.split("/blobs/")
    return pieces[0].split("/")[-1], pieces[-1]
# ---- mutant: keeps the slash in front of the name
subject.partition("/blobs/")
# =>
subject.partition("/blobs")
# ---- mutant: cuts three characters for the container
head.rsplit("/", 1)[-1]
# =>
head[-3:]
# ---- mutant: looks for the word containers anywhere
head.rsplit("/", 1)[-1]
# =>
subject.split("containers/")[-1].split("/")[0]
