resource "aws_secretsmanager_secret" "claimdesk" {
  name        = "claimdesk/database"
  description = "ClaimDesk PostgreSQL connection details"

  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "claimdesk" {
  secret_id = aws_secretsmanager_secret.claimdesk.id

  secret_string = jsonencode({
    username = var.db_username

    password = random_password.db_password.result

    host = aws_db_instance.claimdesk.address

    port = aws_db_instance.claimdesk.port

    dbname = var.db_name

    DATABASE_URL = format(
      "postgresql://%s:%s@%s:%s/%s?sslmode=require",
      var.db_username,
      random_password.db_password.result,
      aws_db_instance.claimdesk.address,
      aws_db_instance.claimdesk.port,
      var.db_name
    )
  })
}
