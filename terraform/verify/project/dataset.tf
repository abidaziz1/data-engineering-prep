variable "env" {
  type = string
}

variable "layer" {
  type = string
}

resource "aws_s3_bucket" "this" {
  bucket = "brewline-${var.env}-${var.layer}"
}

resource "aws_glue_catalog_database" "this" {
  name = "brewline_${var.env}_${var.layer}"
}

output "bucket" {
  value = aws_s3_bucket.this.bucket
}
