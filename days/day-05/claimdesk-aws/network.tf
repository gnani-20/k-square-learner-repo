resource "aws_db_subnet_group" "claimdesk" {
  name       = "claimdesk-db-subnet-group"
  subnet_ids = var.db_subnet_ids

  tags = {
    Name = "claimdesk-db-subnet-group"
  }
}

resource "aws_security_group" "rds" {
  name        = "claimdesk-rds-sg"
  description = "PostgreSQL access from Kubernetes"
  vpc_id      = var.vpc_id

  tags = {
    Name = "claimdesk-rds-sg"
  }
}

resource "aws_vpc_security_group_ingress_rule" "postgres" {
  for_each = var.k8s_security_group_ids

  security_group_id = aws_security_group.rds.id

  referenced_security_group_id = each.value

  ip_protocol = "tcp"

  from_port = 5432
  to_port   = 5432

  description = "Allow PostgreSQL from Kubernetes nodes"
}
