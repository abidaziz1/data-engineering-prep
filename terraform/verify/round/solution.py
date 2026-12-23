def check(plan, protected):
    """Return the sorted addresses of protected resources that this plan would destroy."""
    blocked = []
    for item in plan.get("resource_changes", []):
        # A replacement is ["delete", "create"] or ["create", "delete"]. Both destroy the old object.
        if item["type"] in protected and "delete" in item["change"]["actions"]:
            blocked.append(item["address"])
    return sorted(blocked)
