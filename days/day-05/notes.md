# Day 5 — Autoscaling, Network Security and a Managed Database in a New Region

**Trainee:** Tadiparthi Gnaneswar
**Cluster:** self-built kubeadm cluster, Kubernetes v1.30.8 (`kmaster` + `kworker1`, containerd, Calico) on AWS EC2, us-east-2 (Ohio)
**App:** ClaimDesk (`gnani20/claimdesk:v1`, FastAPI + PostgreSQL)

## Objective
- Take ClaimDesk from a single-cluster demo towards a production shape:
  - automatic scaling (HPA)
  - least-privilege networking (NetworkPolicy)
  - a managed database provisioned as code (Terraform + Amazon RDS + Secrets Manager)
- Then, as the assignment asks, move the database to a **new AWS region** while the app stays on the existing cluster.

## Outcome at a glance
- ✅ ClaimDesk serves reads and writes from **RDS PostgreSQL 16 in us-east-1** while running on the kubeadm cluster in **us-east-2**. It connects over **private cross-region VPC peering** with **TLS**, and the database is **not publicly accessible**.
- ✅ **NetworkPolicies:** default-deny namespace, 5 policies; every allowed path works and all 4 deny tests are blocked.
- ✅ **HPA:** scaled **2 → 4 → 6 → 2** with the right events. I also found and explained why CPU-based scaling barely reacts to a latency-bound workload.
- ✅ Everything is reproducible from code: Terraform (`plan: 18 to add`) and Kubernetes manifests. No secrets in Git or on screen.

## Summary

| Area | What I did | Result |
|---|---|---|
| HPA (class) | Metrics Server, CPU-based HPA (1–10 pods, 40%), BusyBox load generator | ✅ Scaled **1 → 4 → 8**, then **8 → 5 → 1** after the load stopped |
| NetworkPolicy (class) | Default-deny plus 4 allow rules for ClaimDesk, PostgreSQL and DNS | ✅ All allowed paths worked. Unauthorised pod → DB, app → internet and DB → internet were all blocked |
| RDS + Terraform (class) | `claimdesk-aws` project: RDS PostgreSQL 16, security group, subnet group and Secrets Manager secret | ✅ `Plan: 7 to add`. The app read and wrote claims in RDS over SSL. Destroyed afterwards (`7 destroyed`) |
| **Assignment** | **New database in a new region** (us-east-1), connected privately to the Ohio cluster, plus **HPA** and **NetworkPolicies** for that app | ✅ `18 added`. The app reads and writes through cross-region VPC peering over SSL. NetworkPolicies: 4/4 deny tests blocked. HPA scaled **2 → 4 → 6** under load and back to **2** afterwards |

---

## Part A — Class exercises

### A1. Horizontal Pod Autoscaler
- I installed Metrics Server. `kubectl top` then reported node and pod usage.
- **Setup:**
  - Deployment `claimdesk-hpa` with requests `cpu: 150m` and limits `400m`.
  - A Service with `targetPort: 8000`, which fixes a port mismatch in the handout.
  - HPA: min 1, max 10, target 40% CPU. That works out to about 60m per pod.
- **Under load:** the HPA events showed `New size: 4` and then `New size: 8`, with reason *cpu above target*. CPU settled at about **41%/40%** across 8 pods, so the controller had converged and didn't need 10 pods.
- **After the load stopped:** CPU dropped to 1%. The HPA waited for its **~5-minute scale-down stabilisation window**, then scaled `8 → 5 → 1` with reason *All metrics below target*. The window stops replica counts flapping on short traffic dips.

### A2. NetworkPolicy
- **Baseline before any policy:** an unauthorised pod could reach PostgreSQL (`accepting connections`), and the app could reach the internet.
- **Policies applied:** `default-deny-all`, DB ingress only from ClaimDesk, ClaimDesk egress only to the DB, DNS, and app ingress on 8000.
- **Results after:**

| Path | Result |
|---|---|
| Request → ClaimDesk :8000 | ✅ HTTP 200 |
| ClaimDesk → DNS | ✅ resolves `postgres` |
| ClaimDesk → PostgreSQL :5432 | ✅ `Connection successful` |
| Unauthorised pod → PostgreSQL | ⛔ `no response` |
| ClaimDesk → 1.1.1.1:443 | ⛔ blocked |
| PostgreSQL → internet | ⛔ blocked |
| PostgreSQL → ClaimDesk (new connection) | ⛔ blocked |

- **Lesson:** I ran a test command *inside* the PostgreSQL container under `timeout`. When `timeout` killed the shell, the postmaster (PID 1) treated it as a crashed backend and entered recovery for a second, and one POST failed with HTTP 500. Connectivity tests belong in a separate pod, never in the database container.

### A3. Amazon RDS with Terraform and Secrets Manager
- **Project:** `claimdesk-aws/`, with `provider.tf`, `variables.tf`, `terraform.tfvars`, `network.tf`, `rds.tf`, `secrets.tf`, `outputs.tf` and `.gitignore`.
- **Infrastructure:** `Plan: 7 to add` gave RDS PostgreSQL 16 (db.t3.micro, gp3, encrypted, **not public**, Single-AZ), a security group that admits only the node security group, and the secret `claimdesk/database`.
- **Secret sync:** `aws secretsmanager get-secret-value` piped through `jq -er`, then `kubectl create secret … --dry-run=client | kubectl apply -f -`. The URL is never printed, and the Deployment is restarted so it picks up the new environment variable.
- **Results:**
  - Two claims created (HTTP 201).
  - `psql` straight to RDS over SSL showed the `claims` table with 2 rows.
  - Deleted pods came back with the data intact.
  - With 3 replicas, requests were served by 3 different hostnames, all sharing the same RDS database.
- **Clean-up:** I switched the app back to the in-cluster PostgreSQL, then `terraform destroy` reported `7 destroyed`. No RDS instance, secret or security group was left.

---

## Part B — Assignment: new database in a new region

**Task from the instructor:** set up a new database in a new region, get the claims app working with it, and implement an HPA and NetworkPolicies for that app.

### B1. Design

```
 us-east-2 (Ohio)                                    us-east-1 (N. Virginia)
 VPC 172.31.0.0/16                                   VPC 10.20.0.0/16 (new, private, no IGW)
 ┌────────────────────────────┐   VPC peering       ┌──────────────────────────────┐
 │ kubeadm cluster            │  pcx-0393…f349      │ RDS PostgreSQL 16.13         │
 │  ns: claimdesk             │◄═══════════════════►│ claimdesk-dr-postgres        │
 │   claimdesk pods (HPA 2–6) │  TCP 5432, SSL      │ not public · encrypted       │
 │   default-deny + 4 allows  │                     │ SG: only the 2 node IPs /32  │
 └────────────────────────────┘                     │ Secrets Manager:             │
                                                    │  claimdesk/dr/database       │
                                                    └──────────────────────────────┘
```

**Decisions and why:**
- **New VPC with a non-overlapping CIDR (`10.20.0.0/16`).** The default VPCs in both regions use `172.31.0.0/16`, and AWS cannot peer VPCs whose CIDRs overlap.
- **Cross-region VPC peering instead of a public database.** The database stays `publicly_accessible = false`, and traffic stays on the AWS backbone. No NAT gateway, internet gateway or extra EC2 instance is needed.
- **Security group allows the two node IPs (`/32`), not a security group.** Security-group references don't work across regions over peering. Pod traffic leaves through the node IP because Calico masquerades it (natOutgoing), so allowing the node IPs is enough.
- **Credentials live in Secrets Manager in the database's region.** Terraform generates the password, and the AWS CLI + `jq` + `kubectl` sync it into the Kubernetes Secret without printing it.
- **RDS PostgreSQL instance rather than Aurora.** It's within the Free Tier limits and fast to create. Moving to an Aurora cluster or Multi-AZ is a change to `rds.tf` only.

### B2. Terraform (`claimdesk-dr/`)

| File | Contents |
|---|---|
| `versions.tf` | Two AWS providers: `aws.k8s` (us-east-2) and `aws.db` (us-east-1), plus `random` |
| `variables.tf` | Regions, Kubernetes VPC ID and CIDR, node IPs, database VPC CIDR, instance class, database name and user |
| `network.tf` | New VPC and 2 subnets in 2 AZs, route table, **peering connection and accepter**, routes both ways, database security group |
| `rds.tf` | Random password, DB subnet group, `aws_db_instance` (PG 16, db.t3.micro, gp3, encrypted, private) |
| `secrets.tf` | `claimdesk/dr/database` with username, password, host, port, dbname and `DATABASE_URL` (`sslmode=require`) |
| `outputs.tf` | Region, VPC ID, peering ID, RDS endpoint, secret name. No password |

- `terraform plan` gave **`Plan: 18 to add, 0 to change, 0 to destroy`**. The only change on the Ohio side is one route.
- `terraform apply` gave **`Apply complete! Resources: 18 added`** in 7m 46s.
- **Verified:** the peering is **active** (`172.31.0.0/16 us-east-2 ↔ 10.20.0.0/16 us-east-1`), and RDS is **available** in us-east-1b: PG 16.13, `Public=False`, `Encrypted=True`.

### B3. Connecting the app (namespace `claimdesk`)

```bash
DATABASE_URL=$(aws secretsmanager get-secret-value --region us-east-1 \
  --secret-id claimdesk/dr/database --query SecretString --output text \
  | jq -er '.DATABASE_URL | select(type == "string" and length > 0)')
printf '%s' "$DATABASE_URL" | kubectl -n claimdesk create secret generic claimdesk-db \
  --from-file=DATABASE_URL=/dev/stdin --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f app.yaml -f hpa.yaml      # Deployment (2 replicas, probes, requests/limits) + Service + HPA
```

| Check | Result |
|---|---|
| Rollout | ✅ 2/2 Ready, *inside the already locked-down namespace* |
| `GET /ready` through the Service | ✅ HTTP 200 |
| `POST /claims` → `GET /claims` | ✅ HTTP 201, then the claim reads back |
| RDS hostname resolved inside the pod | ✅ `10.20.1.202`, a **private** IP in the new VPC |
| `inet_server_addr()` / version / SSL | ✅ `10.20.1.202` / `16.13` / `ssl = True` |

### B4. NetworkPolicies (`netpol.yaml`)

| # | Policy | Effect |
|---|---|---|
| 1 | `default-deny-all` | Blocks all ingress and egress for every pod in `claimdesk` |
| 2 | `allow-dns` | All pods → CoreDNS on 53/UDP+TCP |
| 3 | `allow-claimdesk-http-ingress` | Anything → ClaimDesk on 8000 (it is the system's entry point) |
| 4 | `allow-claimdesk-to-dr-database` | ClaimDesk → `ipBlock 10.20.0.0/16` on 5432 only, i.e. the new-region database |
| 5 | `allow-loadgen-to-claimdesk` | Only pods labelled `role=load-generator` may call ClaimDesk from inside the namespace |

| Test | Expected | Result |
|---|---|---|
| ClaimDesk → new-region RDS :5432 | Allow | ✅ `Connection successful` |
| ClaimDesk → DNS | Allow | ✅ resolves the RDS name |
| Rogue pod (no label) → RDS :5432 | Deny | ⛔ `no response` |
| Rogue pod → ClaimDesk Service :80 | Deny | ⛔ blocked (timeout) |
| ClaimDesk → internet 1.1.1.1:443 | Deny | ⛔ blocked |
| ClaimDesk → old in-cluster `postgres.default` :5432 | Deny | ⛔ blocked |

The database is protected at two layers. In Kubernetes, only ClaimDesk pods may open connections to `10.20.0.0/16:5432`. In AWS, the RDS security group only admits the two node IPs. A compromised pod elsewhere in the namespace can reach neither the database nor the internet.

### B5. Horizontal Pod Autoscaler (`hpa.yaml`)

- **Settings:** min 2, max 6, target 50% CPU, with requests of `cpu: 150m`.
- **First test, 1 request loop:** CPU stayed at **~17%** and nothing scaled.
  - **Why:** every request now waits on a database round trip to another region, so the pods are **latency-bound, not CPU-bound**.
  - **Lesson:** CPU-based autoscaling doesn't respond to I/O-bound load. In production I'd add a request-rate or latency metric (for example custom metrics or KEDA), or keep the database in the same region and use the cross-region copy only for DR.
- **Second test, 10 parallel request loops** (times are relative to the start of the load):

```
[t+0s   ] CPU=53%/50%  REPLICAS=2
[t+15s  ] CPU=150%/50% REPLICAS=2
[t+30s  ] CPU=152%/50% REPLICAS=4     ← SuccessfulRescale: New size: 4
[t+45s  ] CPU=100%/50% REPLICAS=6     ← SuccessfulRescale: New size: 6 (maxReplicas)
[t+75s  ] CPU=55%/50%  REPLICAS=6
[t+105s ] CPU=54%/50%  REPLICAS=6     ← every pod ~75–88m CPU
```

After the load generator was deleted, CPU fell to 2% and the HPA waited for its scale-down stabilisation window (~5 min) before scaling down (times are relative to stopping the load):

```
[t+0s   ] CPU=9%/50%  REPLICAS=6     ← load stopped
[t+4m20s] CPU=2%/50%  REPLICAS=6     ← still in the stabilisation window
[t+4m40s] CPU=2%/50%  REPLICAS=5     ← SuccessfulRescale: New size: 5; All metrics below target
[t+5m00s] CPU=2%/50%  REPLICAS=2     ← SuccessfulRescale: New size: 2 (minReplicas)
```

The load generator could reach the app only because of policy 5 (`role=load-generator`). The rogue pod without that label was blocked, as shown in B4.

### B6. Problems I hit

| Problem | Cause | Fix |
|---|---|---|
| AWS console session expired | Console sign-in timeout | Signed in again and started the stopped cluster nodes |
| Couldn't peer the default VPCs | Both default VPCs use `172.31.0.0/16` | Created a new database VPC with `10.20.0.0/16` |
| One pod restarted once at first rollout | Two replicas ran `CREATE TABLE IF NOT EXISTS` at the same moment on the fresh database | The kubelet restarted it and it recovered. A production fix is a one-off migration Job before the Deployment |
| HPA didn't react to light load | The workload is latency-bound across regions (see B5) | Raised the concurrency for the test. Noted the need for a request-based metric |

### B7. Cost and clean-up
- **Running now:** db.t3.micro, 20 GiB gp3, one secret, and VPC peering, where data transfer is charged per GB across regions.
- **Removing it:** `cd ~/claimdesk-dr && terraform destroy` deletes all 18 resources, including the route in the Ohio VPC.
- **Before destroying:** delete the `claimdesk` namespace, or point the app at another database.
- **Credentials:** the `eksroleec2` role was attached to the master only while Terraform and the CLI needed it, and was detached straight afterwards.

## What I would do next for production
| Area | Improvement |
|---|---|
| Database availability | Turn on `multi_az = true`, or use an Aurora PostgreSQL cluster. Keep a **cross-region read replica** for DR instead of making the remote region primary |
| Latency | Keep the primary database in the same region as the app, and fail over to the other region only in a disaster |
| Autoscaling signal | Scale on request rate or latency (custom metrics / KEDA), not only CPU |
| Schema migrations | Run a one-off Kubernetes Job before the Deployment, so replicas don't race to create tables |
| Secrets | Sync with External Secrets Operator (or the Secrets Store CSI driver) instead of a manual CLI step, and turn on Kubernetes Secret encryption at rest |
| TLS | Use `sslmode=verify-full` with the RDS CA bundle, so the client also verifies the server certificate |
| Terraform state | Use a remote, encrypted S3 backend with locking, because the state contains the database password |

## How I used AI
- An AI assistant worked as a pair operator. It ran the commands in my terminal, drafted the Terraform and YAML, and helped me debug.
- **What I checked myself:** every result in these notes against the actual command output, including the plan and apply counts, the peering status, the private IP and SSL checks, and the allow/deny and HPA results.
- I can explain each design decision and each result above.

## Key takeaways
1. **Network design comes first in multi-region work.** Overlapping CIDRs make VPC peering impossible, so plan the address ranges up front.
2. **Defence in depth:** Kubernetes NetworkPolicy (which pod may talk) plus the AWS security group (which node may talk) plus a private database plus TLS.
3. **Autoscaling needs the right signal.** CPU is a good proxy only for CPU-bound work, and a remote database turns the app into an I/O-bound workload.
4. **Secrets stay out of Git and terminals.** They are generated by Terraform, stored in Secrets Manager, and synced into Kubernetes without being printed.
