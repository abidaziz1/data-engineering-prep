def check(plan, protected):
    return sorted(i["address"] for i in plan.get("resource_changes", [])
                  if "delete" in i["change"]["actions"])
