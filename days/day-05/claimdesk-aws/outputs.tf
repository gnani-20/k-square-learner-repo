output "rds_endpoint" {
  value = aws_db_instance.claimdesk.address
}

output "rds_port" {
  value = aws_db_instance.claimdesk.port
}

output "database_name" {
  value = aws_db_instance.claimdesk.db_name
}

output "secret_name" {
  value = aws_secretsmanager_secret.claimdesk.name
}

output "rds_security_group" {
  value = aws_security_group.rds.id
}
