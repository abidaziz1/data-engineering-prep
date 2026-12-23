def check(plan, protected):
    return sorted(i["address"] for i in plan.get("resource_changes", [])
                  if i["type"] in protected and i["change"]["actions"] not in (["create"], ["no-op"]))
