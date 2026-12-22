resource "aws_secretsmanager_secret" "db" {
  provider                = aws.db
  name                    = "claimdesk/dr/database"
  description             = "ClaimDesk DR PostgreSQL connection details (us-east-1)"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "db" {
  provider  = aws.db
  secret_id = aws_secretsmanager_secret.db.id
  secret_string = jsonencode({
    username = var.db_username
    password = random_password.db.result
    host     = aws_db_instance.claimdesk.address
    port     = aws_db_instance.claimdesk.port
    dbname   = var.db_name
    DATABASE_URL = format("postgresql://%s:%s@%s:%s/%s?sslmode=require",
      var.db_username, random_password.db.result,
    aws_db_instance.claimdesk.address, aws_db_instance.claimdesk.port, var.db_name)
  })
}
