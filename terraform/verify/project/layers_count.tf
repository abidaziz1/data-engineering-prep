variable "layers" {
  type    = list(string)
  default = ["raw", "clean", "mart"]
}

resource "aws_s3_bucket" "layer" {
  count  = length(var.layers)
  bucket = "brewline-${var.layers[count.index]}"
}
