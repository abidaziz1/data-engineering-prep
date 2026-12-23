ephemeral "random_password" "warehouse" {
  length = 20
}

resource "aws_secretsmanager_secret" "warehouse" {
  name = "brewline/warehouse"
}

resource "aws_secretsmanager_secret_version" "warehouse" {
  secret_id                = aws_secretsmanager_secret.warehouse.id
  secret_string_wo         = ephemeral.random_password.warehouse.result
  secret_string_wo_version = 1
}
