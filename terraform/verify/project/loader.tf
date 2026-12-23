data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["glue.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "read_raw" {
  statement {
    actions   = ["s3:GetObject", "s3:ListBucket"]
    resources = [aws_s3_bucket.raw.arn, "${aws_s3_bucket.raw.arn}/*"]
  }
}

resource "aws_iam_role" "loader" {
  name               = "brewline-loader"
  assume_role_policy = data.aws_iam_policy_document.assume.json
  tags               = { team = "data" }
}

resource "aws_iam_role_policy" "loader" {
  name   = "read-raw"
  role   = aws_iam_role.loader.id
  policy = data.aws_iam_policy_document.read_raw.json
}
