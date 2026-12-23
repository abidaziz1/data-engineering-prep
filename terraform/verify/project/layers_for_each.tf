variable "layers" {
  type    = list(string)
  default = ["raw", "clean", "mart"]
}

resource "aws_s3_bucket" "layer" {
  for_each = toset(var.layers)
  bucket   = "brewline-${each.key}"
}
