# ---------- New private VPC for the database (us-east-1) ----------
data "aws_availability_zones" "db" {
  provider = aws.db
  state    = "available"
}

resource "aws_vpc" "db" {
  provider             = aws.db
  cidr_block           = var.db_vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true
  tags                 = { Name = "claimdesk-dr-vpc" }
}

resource "aws_subnet" "db" {
  provider          = aws.db
  count             = 2
  vpc_id            = aws_vpc.db.id
  cidr_block        = cidrsubnet(var.db_vpc_cidr, 8, count.index)
  availability_zone = data.aws_availability_zones.db.names[count.index]
  tags              = { Name = "claimdesk-dr-db-${count.index}" }
}

resource "aws_route_table" "db" {
  provider = aws.db
  vpc_id   = aws_vpc.db.id
  tags     = { Name = "claimdesk-dr-rt" }
}

resource "aws_route_table_association" "db" {
  provider       = aws.db
  count          = 2
  subnet_id      = aws_subnet.db[count.index].id
  route_table_id = aws_route_table.db.id
}

# ---------- Cross-region VPC peering: Ohio (k8s) <-> N. Virginia (db) ----------
resource "aws_vpc_peering_connection" "k8s_to_db" {
  provider    = aws.k8s
  vpc_id      = var.k8s_vpc_id
  peer_vpc_id = aws_vpc.db.id
  peer_region = var.db_region
  auto_accept = false
  tags        = { Name = "claimdesk-k8s-to-dr-db" }
}

resource "aws_vpc_peering_connection_accepter" "db" {
  provider                  = aws.db
  vpc_peering_connection_id = aws_vpc_peering_connection.k8s_to_db.id
  auto_accept               = true
  tags                      = { Name = "claimdesk-k8s-to-dr-db" }
}

# Routes in both directions through the peering connection
data "aws_route_tables" "k8s" {
  provider = aws.k8s
  vpc_id   = var.k8s_vpc_id
}

resource "aws_route" "k8s_to_db" {
  provider                  = aws.k8s
  for_each                  = toset(data.aws_route_tables.k8s.ids)
  route_table_id            = each.value
  destination_cidr_block    = var.db_vpc_cidr
  vpc_peering_connection_id = aws_vpc_peering_connection_accepter.db.id
}

resource "aws_route" "db_to_k8s" {
  provider                  = aws.db
  route_table_id            = aws_route_table.db.id
  destination_cidr_block    = var.k8s_vpc_cidr
  vpc_peering_connection_id = aws_vpc_peering_connection_accepter.db.id
}

# ---------- Database security group: only the two Kubernetes nodes ----------
resource "aws_security_group" "rds" {
  provider    = aws.db
  name        = "claimdesk-dr-rds-sg"
  description = "PostgreSQL from the ClaimDesk kubeadm nodes over VPC peering"
  vpc_id      = aws_vpc.db.id
  tags        = { Name = "claimdesk-dr-rds-sg" }
}

resource "aws_vpc_security_group_ingress_rule" "postgres" {
  provider          = aws.db
  for_each          = toset(var.k8s_node_cidrs)
  security_group_id = aws_security_group.rds.id
  cidr_ipv4         = each.value
  ip_protocol       = "tcp"
  from_port         = 5432
  to_port           = 5432
  description       = "PostgreSQL from Kubernetes node ${each.value}"
}
