variable "warehouse_password" {
  type      = string
  sensitive = true
}

resource "aws_secretsmanager_secret" "warehouse" {
  name = "brewline/warehouse"
}

resource "aws_secretsmanager_secret_version" "warehouse" {
  secret_id     = aws_secretsmanager_secret.warehouse.id
  secret_string = var.warehouse_password
}
