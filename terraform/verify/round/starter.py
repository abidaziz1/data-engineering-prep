def check(plan, protected):
    """Return the sorted addresses of protected resources that this plan would destroy.

    plan       the JSON of `terraform show -json saved.tfplan`, already parsed
    protected  a set of resource types that hold data, such as {"aws_s3_bucket"}
    """
    # plan["resource_changes"] is a list. Each item has "address", "type" and
    # item["change"]["actions"], a list such as ["update"] or ["delete", "create"].
    return []
