variable "env" {
  type = string

  validation {
    condition     = contains(["dev", "prod"], var.env)
    error_message = "env must be dev or prod."
  }
}

module "dataset" {
  source   = "./modules/dataset"
  for_each = toset(["raw", "clean"])

  env   = var.env
  layer = each.key
}

output "buckets" {
  value = [for d in module.dataset : d.bucket]
}
