# ---- says
Each test runs your script in a folder with its own `checkov.json`, then reads what you print and the number that the script exits with.
# ---- script
# ---- tests
import json


def check(cid, path, name):
    return {'check_id': cid, 'file_path': path, 'check_name': name}


DENY = 'Ensure default network access rule for Storage Accounts is set to deny'
OPEN = check('CKV_AZURE_35', '/examples/lake_open.bicep', DENY)
OFF = check('CKV_AZURE_35', '/examples/lake_public_off.bicep', DENY)
PASSED = [check('CKV_AZURE_3', '/examples/lake_open.bicep', 'Ensure that supportsHttpsTrafficOnly is set to true'),
          check('CKV_AZURE_44', '/examples/lake_open.bicep', 'Ensure Storage Account is using the latest version of TLS encryption')]
FIVE = [OPEN, OFF,
        check('CKV_AZURE_190', '/infra/lake.bicep', 'Ensure that Storage blobs restrict public access'),
        check('CKV_AZURE_59', '/infra/lake.bicep', 'Ensure that Storage accounts disallow public access'),
        check('CKV_AZURE_206', '/infra/backup.bicep', 'Ensure that Storage Accounts use replication')]


def scan(failed):
    text = json.dumps({'check_type': 'bicep', 'results': {'passed_checks': PASSED, 'failed_checks': failed, 'skipped_checks': []}})
    out = program({'checkov.json': text})
    lines = [x for x in out['printed'] if x.strip()]

    def named(c):
        return [i for i, x in enumerate(lines) if c['check_id'] in x and c['file_path'] in x and c['check_name'] in x]

    used = set()
    for c in failed:
        free = [i for i in named(c) if i not in used]
        if free:
            used.add(free[0])
    return {'exit code': out['exit'], 'failed checks on a line of their own': len(used), 'passed checks printed': sum(1 for c in PASSED if named(c))}


def want(failed):
    return {'exit code': 1 if failed else 0, 'failed checks on a line of their own': len(failed), 'passed checks printed': 0}


def ask(label, failed, why, page=False):
    case(label, 'gate.py, with %d failed checks and %d passed checks in checkov.json' % (len(failed), len(PASSED)), lambda: scan(failed), want(failed), why=why, page=page,
         data={'failed_checks': failed} if failed else None)


ask('the two failed checks of the recorded scan', [OPEN, OFF], 'One line for each failed check, with the id, the file and the name. The script then exits with 1, so the pipeline step fails.', page=True)
ask('nothing failed', [], 'With no failed check the script exits with 0, or the pipeline stops for no reason.')
ask('one failed check among the passed ones', [OFF], 'One failed check is enough to stop. Passed checks are not part of the report.')
ask('five failed checks', FIVE, 'Print every failed check, and exit with 1. The number of failed checks is not the exit code.')
# ---- right: Print each failed check, then exit with 1 if there is one
# ---- wrong: Exit with the number of failed checks
import json
import sys

results = json.load(open("checkov.json"))["results"]
failed = results["failed_checks"]
for check in failed:
    print(check["check_id"], check["file_path"], check["check_name"])
sys.exit(len(failed))
# ---- wrong: Print the lines, then always exit with 1
import json
import sys

results = json.load(open("checkov.json"))["results"]
for check in results["failed_checks"]:
    print(check["check_id"], check["file_path"], check["check_name"])
sys.exit(1)
# ---- mutant: prints two checks at most
for check in failed:
# =>
for check in failed[:2]:
# ---- mutant: prints the passed checks too
results["failed_checks"]
# =>
results["failed_checks"] + results["passed_checks"]
# ---- mutant: stops only when there are two
sys.exit(1 if failed else 0)
# =>
sys.exit(1 if len(failed) > 1 else 0)
