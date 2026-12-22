resource "random_password" "db_password" {
  length  = 24
  special = false
}

resource "aws_db_instance" "claimdesk" {
  identifier = "claimdesk-postgres"

  engine         = "postgres"
  engine_version = var.db_engine_version

  instance_class = var.db_instance_class

  allocated_storage = 20
  storage_type      = var.db_storage_type

  storage_encrypted = true

  db_name  = var.db_name
  username = var.db_username
  password = random_password.db_password.result

  port = 5432

  db_subnet_group_name = aws_db_subnet_group.claimdesk.name

  vpc_security_group_ids = [
    aws_security_group.rds.id
  ]

  publicly_accessible = false

  multi_az = false

  backup_retention_period = 0

  deletion_protection = false

  skip_final_snapshot = true

  auto_minor_version_upgrade = true

  tags = {
    Name = "claimdesk-postgres"
  }
}
