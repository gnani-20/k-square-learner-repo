variable "vpc_id" {
  description = "Existing Kubernetes VPC"
  type        = string
}

variable "db_subnet_ids" {
  description = "Existing subnets in different AZs"
  type        = list(string)

  validation {
    condition     = length(var.db_subnet_ids) >= 2
    error_message = "Provide at least two subnet IDs."
  }
}

variable "k8s_security_group_ids" {
  description = "Security groups of Kubernetes nodes"
  type        = set(string)
}

variable "db_instance_class" {
  description = "RDS instance type"
  type        = string
  default     = "db.t3.micro"
}

variable "db_name" {
  description = "Database name"
  type        = string
  default     = "claimdesk"
}

variable "db_username" {
  description = "Database username"
  type        = string
  default     = "claimadmin"
}

variable "db_engine_version" {
  description = "PostgreSQL major version"
  type        = string
  default     = "16"
}

variable "db_storage_type" {
  description = "RDS storage type"
  type        = string
  default     = "gp3"
}
