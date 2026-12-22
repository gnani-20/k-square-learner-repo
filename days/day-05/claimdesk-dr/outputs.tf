output "db_region" {
  value = var.db_region
}

output "db_vpc_id" {
  value = aws_vpc.db.id
}

output "peering_connection_id" {
  value = aws_vpc_peering_connection.k8s_to_db.id
}

output "rds_endpoint" {
  value = aws_db_instance.claimdesk.address
}

output "secret_name" {
  value = aws_secretsmanager_secret.db.name
}
