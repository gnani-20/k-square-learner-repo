terraform {
  required_version = ">= 1.10.0"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.7" }
  }
}

# Region where the kubeadm cluster runs (Ohio)
provider "aws" {
  alias  = "k8s"
  region = var.k8s_region
}

# New region for the database (N. Virginia)
provider "aws" {
  alias  = "db"
  region = var.db_region
}
