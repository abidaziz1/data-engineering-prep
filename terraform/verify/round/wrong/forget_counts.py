def check(plan, protected):
    return sorted(i["address"] for i in plan.get("resource_changes", [])
                  if i["type"] in protected and set(i["change"]["actions"]) & {"delete", "forget"})
