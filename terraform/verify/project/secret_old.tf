resource "random_password" "warehouse" {
  length = 20
}

resource "aws_secretsmanager_secret" "warehouse" {
  name = "brewline/warehouse"
}

resource "aws_secretsmanager_secret_version" "warehouse" {
  secret_id     = aws_secretsmanager_secret.warehouse.id
  secret_string = random_password.warehouse.result
}

output "warehouse_password" {
  value     = random_password.warehouse.result
  sensitive = true
}
