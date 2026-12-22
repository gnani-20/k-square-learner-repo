variable "k8s_region" {
  type    = string
  default = "us-east-2"
}

variable "db_region" {
  type    = string
  default = "us-east-1"
}

variable "k8s_vpc_id" {
  description = "VPC of the kubeadm cluster"
  type        = string
  default     = "vpc-0d1c75dbf083c50a2"
}

variable "k8s_vpc_cidr" {
  type    = string
  default = "172.31.0.0/16"
}

variable "k8s_node_cidrs" {
  description = "Private IPs of the Kubernetes nodes (Pod traffic is SNAT-ed to the node IP)"
  type        = list(string)
  default     = ["172.31.45.92/32", "172.31.37.44/32"]
}

variable "db_vpc_cidr" {
  description = "Must not overlap with the Kubernetes VPC, so the VPCs can be peered"
  type        = string
  default     = "10.20.0.0/16"
}

variable "db_instance_class" {
  type    = string
  default = "db.t3.micro"
}

variable "db_name" {
  type    = string
  default = "claimdesk"
}

variable "db_username" {
  type    = string
  default = "claimadmin"
}
