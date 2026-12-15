# Day 2 notes: ClaimDesk on Kubernetes

**Client:** Meridian Mutual (Ramesh Iyer, IT head)
**Goal:** show that ClaimDesk runs the way production runs: several copies behind one address, replaced automatically when one fails.
**Scope:** deploy the production ClaimDesk image to Kubernetes with its database, prove it serves claims, and test how it behaves when an app pod and the database pod fail.
**Environment:** AWS in place of GCP, with the same steps and the same files:

| Task item (GCP) | Used here (AWS) |
|---|---|
| `fde-vm` | EC2 management host (`t3.micro`, us-east-1) |
| GKE cluster `fde`, 2 nodes | EKS cluster `gnani-cluster` (Kubernetes v1.37), 3 × `t3.micro` worker nodes, namespace `gnani` |
| Artifact Registry `claimdesk` | Amazon ECR `dev/claimdesk` |

**Image used:** `117676878010.dkr.ecr.us-east-1.amazonaws.com/dev/claimdesk:day1`, pushed to Amazon ECR, digest `sha256:03fb3bb3e0c4b0d88c4da64cf5c248de4fcaddb15df535ff322b5adc74b66d71` (multi-stage, non-root `appuser`, health check on `/health`).

### Results at a glance

| Test | Result |
|---|---|
| Deploy 2 app replicas and Postgres | ✅ 3 pods Running, the app replicas on different nodes |
| `GET /claims` returns the 4 sample claims | ✅ |
| Delete one app pod | ✅ Replaced automatically in about 1 second, and the other replica kept serving |
| Delete the Postgres pod | ✅ Behaved as expected: the pod was replaced automatically, but the 4 claims were lost because Postgres uses `emptyDir` storage (to be fixed with persistent storage) |

```
$ aws ecr list-images --repository-name dev/claimdesk --region us-east-1
  "imageDigest": "sha256:03fb3bb3e0c4b0d88c4da64cf5c248de4fcaddb15df535ff322b5adc74b66d71",
  "imageTag": "day1"
```

---

## Deployment

The three TODOs in `k8s/` were completed:

| TODO | File | Done |
|---|---|---|
| 1 | `k8s/config.yaml` | Database password set in both `CHANGE_ME` places (letters and numbers only; this file is **not** committed because it holds the password) |
| 2 | `k8s/app.yaml` | `replicas: 2` |
| 3 | `k8s/app.yaml` | Image set to `117676878010.dkr.ecr.us-east-1.amazonaws.com/dev/claimdesk:day1` |

`grep -rn "CHANGE_ME\|YOUR_PROJECT_ID" k8s/` finds no values left to fill. The settings and database were applied first, then the app:

```
$ kubectl apply -n gnani -f k8s/config.yaml -f k8s/postgres.yaml
configmap/claimdesk-config created
secret/claimdesk-secret created
deployment.apps/postgres created
service/postgres created
$ kubectl apply -n gnani -f k8s/app.yaml
deployment.apps/claimdesk created
service/claimdesk created
```

Proof through `kubectl port-forward -n gnani svc/claimdesk 8080:80`:

```
$ curl localhost:8080/health   ->  {"status":"ok"}
$ curl localhost:8080/ready    ->  {"status":"ready"}
POST /claims x 4 (the 4 seed.py sample claims)  ->  201 201 201 201
$ curl localhost:8080/claims   ->  4 claims: Rahul Verma (travel), Fatima Shaikh (property),
                                   Arjun Mehta (health), Priya Nair (motor), all "status":"submitted"
```

**Capacity issue found and fixed.** At first the second app pod stayed `Pending` with `0/3 nodes are available: 3 Too many pods`. A `t3.micro` node can hold only **4 pods** (an AWS networking limit), and the 3 nodes were full. Adding a 4th node failed with `VcpuLimitExceeded` (the account's 8-vCPU limit), so I scaled the node group back to 3. To make room, I scaled `metrics-server` in `kube-system` from 2 copies to 1 (it only powers `kubectl top`) and removed a test `nginx` deployment. Both app replicas then ran. In a production cluster I would use larger nodes (for example `t3.medium`, 17 pods each) rather than trim system components.

---

## 1. `kubectl get pods -o wide` before and after deleting one app pod

**Before** (2 app pods and 1 Postgres pod, the app pods on different nodes):

```
$ kubectl get pods -n gnani -o wide
NAME                        READY   STATUS    RESTARTS   AGE   IP               NODE
claimdesk-64b96b78d-8r575   1/1     Running   0          45s   192.168.27.48    ip-192-168-1-79.ec2.internal
claimdesk-64b96b78d-nmmsb   1/1     Running   0          89m   192.168.27.18    ip-192-168-30-148.ec2.internal
postgres-5b8785d7fd-w8pzw   1/1     Running   0          89m   192.168.24.158   ip-192-168-1-79.ec2.internal
```

**Delete one app pod:**

```
$ kubectl delete pod claimdesk-64b96b78d-nmmsb -n gnani
pod "claimdesk-64b96b78d-nmmsb" deleted from gnani namespace
```

**1 second later** (the replacement already exists):

```
NAME                        READY   STATUS              RESTARTS   AGE   IP               NODE
claimdesk-64b96b78d-795mx   0/1     ContainerCreating   0          1s    <none>           ip-192-168-30-148.ec2.internal
claimdesk-64b96b78d-8r575   1/1     Running             0          73s   192.168.27.48    ip-192-168-1-79.ec2.internal
postgres-5b8785d7fd-w8pzw   1/1     Running             0          89m   192.168.24.158   ip-192-168-1-79.ec2.internal
```

**After** (back to 2 running app pods):

```
NAME                        READY   STATUS    RESTARTS   AGE    IP               NODE
claimdesk-64b96b78d-795mx   1/1     Running   0          54s    192.168.27.18    ip-192-168-30-148.ec2.internal
claimdesk-64b96b78d-8r575   1/1     Running   0          2m6s   192.168.27.48    ip-192-168-1-79.ec2.internal
postgres-5b8785d7fd-w8pzw   1/1     Running   0          90m    192.168.24.158   ip-192-168-1-79.ec2.internal
```

**What happened:** The Deployment wants `replicas: 2`, so when I deleted `nmmsb` its ReplicaSet created a new pod (`795mx`) within a second, with no action from me. The scheduler placed it on `ip-192-168-30-148`, the node whose pod slot had just been freed, so the app kept running on two separate nodes. While the new pod started, the other replica (`8r575`) kept serving requests through the `claimdesk` Service. The new pod has a new name, and it can get a different IP, which is why clients use the Service name and not pod IPs.

---

## 2. What happened to the claims when the Postgres pod was deleted, and why

```
Claims before: 4
$ kubectl delete pod postgres-5b8785d7fd-w8pzw -n gnani
pod "postgres-5b8785d7fd-w8pzw" deleted from gnani namespace

$ kubectl get pods -n gnani -o wide
NAME                        READY   STATUS    RESTARTS   AGE     IP               NODE
claimdesk-64b96b78d-795mx   1/1     Running   0          2m15s   192.168.27.18    ip-192-168-30-148.ec2.internal
claimdesk-64b96b78d-8r575   1/1     Running   0          3m27s   192.168.27.48    ip-192-168-1-79.ec2.internal
postgres-5b8785d7fd-z57rt   1/1     Running   0          50s     192.168.24.158   ip-192-168-1-79.ec2.internal

$ curl localhost:8080/claims   ->  []   (HTTP 200)
$ curl localhost:8080/ready    ->  {"status":"ready"}
```

**What happened:** Kubernetes replaced the database pod automatically (new pod `z57rt`), and the app reconnected to it through the `postgres` Service, so `/ready` stayed green. **But all 4 claims were gone:** `GET /claims` returned an empty list.

**Why:** `k8s/postgres.yaml` stores the database files in an `emptyDir` volume. An `emptyDir` lives and dies with its pod, so deleting the pod deleted the data, and the new pod started with an empty database. Kubernetes restores the *process* (the Deployment), not the *data*. For Meridian Mutual this would mean losing every claim on any restart, node failure or upgrade.

**Fix (Days 2 and 4):** keep the data outside the pod's life, either with a PersistentVolumeClaim (an EBS volume on EKS, a Persistent Disk on GKE) or with a managed database (Amazon RDS or Cloud SQL), and run Postgres as a StatefulSet if it stays in the cluster.

---

## Checklist

| Done when | Status |
|---|---|
| Image is in my registry | ✅ ECR `dev/claimdesk:day1` |
| `kubectl get pods` shows 2 app pods and 1 Postgres pod running | ✅ See the "Before" output above |
| `GET /claims` through port-forward returns the 4 sample claims | ✅ |
| A deleted app pod is replaced without me doing anything | ✅ Replacement created in about 1 second |
| Notes cover the pod test and the database test | ✅ Sections 1 and 2 |
| Work is in my fork on GitHub | ✅ `claims-app/k8s/app.yaml` and this file (`config.yaml` not committed: it holds the password) |
