# ---- says
The tests run your function on the plans that real Terraform made for the course.
# ---- data
spec = importlib.util.spec_from_file_location('check_round', COURSE / 'verify' / 'check_round.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
recorded = module.plans()
DATA = {'cases': [list(c) for c in module.CASES], 'plans': {key: recorded[key] for _, key, _, _ in module.CASES}}
# ---- tests
import json

WHY = {
    'first apply: all new': 'Everything is created. Nothing is destroyed.',
    'a tag changes': 'An update keeps the object. Only a delete destroys it.',
    'bucket renamed': 'A rename without `moved` is a destroy and a create.',
    'renamed, create first': 'A replacement can be `["create", "delete"]`. The order of the two does not matter.',
    'versioning blocks protected too': 'The set of protected types comes from the caller.',
    'database block deleted': 'A block that is gone is a plain delete.',
    'database handed over with removed': '`["forget"]` leaves the object in AWS. Do not block it.',
    'renamed with no moved block': 'A rename without `moved` destroys the old address.',
    'renamed with a moved block': 'A `moved` block renames and destroys nothing.',
    'count loses its first item': 'With `count`, removing one item renumbers the rest, and each one is replaced.',
    'for_each loses one key': 'With `for_each`, only the key that is gone is destroyed.',
    'versioning switched back on': 'A change that brings drift back updates the resource.',
    'an old bucket imported': 'An import creates nothing and destroys nothing.',
}


def ask(label, key, protected, expected, page=False):
    plan = DATA['plans'][key]
    rows = [(c['address'], c['change']['actions']) for c in plan.get('resource_changes', [])]
    case(label, 'check(plan_%s, %d protected types)' % (key, len(protected)), lambda: listed(you.check(json.loads(json.dumps(plan)), set(protected))), expected, why=WHY[label],
         data={'protected': sorted(protected), 'resource_changes': rows}, page=page)


for label, key, protected, expected in sorted(DATA['cases'], key=lambda c: c[1] != 'rename_cbd'):
    ask(label, key, protected, expected, page=key == 'rename_cbd')
# ---- right: Keep the protected items whose actions contain delete
# ---- wrong: Look at the first action only
def check(plan, protected):
    return sorted(i["address"] for i in plan.get("resource_changes", [])
                  if i["type"] in protected and i["change"]["actions"][0] == "delete")
# ---- wrong: Block a delete of any type
def check(plan, protected):
    return sorted(i["address"] for i in plan.get("resource_changes", [])
                  if "delete" in i["change"]["actions"])
# ---- mutant: blocks every change of a protected type
and "delete" in item["change"]["actions"]
# =>
and item["change"]["actions"] not in (["create"], ["no-op"])
# ---- mutant: counts forget as a delete
"delete" in item["change"]["actions"]
# =>
set(item["change"]["actions"]) & {"delete", "forget"}
# ---- mutant: blocks every protected resource
and "delete" in item["change"]["actions"]
# =>

# ---- mutant: counts a plain delete only
"delete" in item["change"]["actions"]
# =>
item["change"]["actions"] == ["delete"]
