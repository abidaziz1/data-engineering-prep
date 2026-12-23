resource "aws_s3_bucket" "scratch" {
bucket="brewline-scratch"
      force_destroy =   true
}
