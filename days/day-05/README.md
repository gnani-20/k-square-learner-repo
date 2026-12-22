# Day 5 code

The code behind `notes.md`, copied as-is from the Kubernetes control-plane node (kmaster, Ohio). Terraform state, provider caches, plan output, logs and the real `terraform.tfvars` are not included: they hold resource IDs and generated values that do not belong in Git.

| Folder | What it is | Notes section |
|---|---|---|
| `hpa/` | Class: CPU-based HorizontalPodAutoscaler demo (`claimdesk-hpa`, 1–10 pods at 40%) | A1 |
| `networkpolicy/` | Class: default-deny plus 4 allow rules for ClaimDesk, PostgreSQL and DNS (`np.yaml`), with the ClaimDesk Deployment and Service used in the test | A2 |
| `claimdesk-aws/` | Class: Amazon RDS PostgreSQL with Terraform and Secrets Manager (7 resources). Copy `terraform.tfvars.example` to `terraform.tfvars` and fill in your own IDs | A3 |
| `claimdesk-dr/` | Assignment: new private VPC and RDS in us-east-1, cross-region VPC peering to the Ohio cluster, secret `claimdesk/dr/database` (18 resources) | B |
| `claimdesk-dr/k8s/` | Assignment: ClaimDesk in namespace `claimdesk` (`app.yaml`), HPA 2–6 pods at 50% (`hpa.yaml`), 5 NetworkPolicies (`netpol.yaml`) | B |

Database passwords are never written in these files: Terraform generates them (`random_password`) and stores the connection URL in AWS Secrets Manager, from which the Kubernetes Secret is created.

```bash
cd claimdesk-dr && terraform init && terraform plan     # 18 to add
kubectl apply -f k8s/app.yaml -f k8s/hpa.yaml -f k8s/netpol.yaml
terraform destroy                                       # removes all 18 resources
```
