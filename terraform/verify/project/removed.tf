removed {
  from = aws_glue_catalog_database.lake

  lifecycle {
    destroy = false
  }
}
