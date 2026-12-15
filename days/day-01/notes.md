# Day 1 notes: running ClaimDesk the way production runs

**Client:** Meridian Mutual (Ramesh Iyer, IT head)
**Goal:** turn the "works on my laptop" ClaimDesk image into one that is safe, small and observable enough to run every day for 40 claims handlers.
**Scope of this submission:** Steps 1–5: the production image, deployment to Kubernetes, and two failure tests.
**Environment:** AWS in place of GCP, with the same steps and the same files:

| Task item (GCP) | Used here (AWS) |
|---|---|
| `fde-vm` | EC2 management host (`t3.micro`, us-east-1) |
| GKE cluster `fde`, 2 nodes | EKS cluster `gnani-cluster` (Kubernetes v1.37), 3 × `t3.micro` worker nodes, namespace `gnani` |
| Artifact Registry `claimdesk` | Amazon ECR `dev/claimdesk` (plus a public copy on Docker Hub) |

The image is cloud-neutral: it runs unchanged on GKE, EKS or any Docker host, and only the registry address changes.

---

## 1. Image size before and after, and the user it runs as

### Measurements

| Image | Build | CONTENT SIZE (compressed) | DISK USAGE (unpacked) |
|---|---|---|---|
| `claimdesk:before` | `python:3.12` (full), single stage, `COPY . .`, runs as root | **456 MB** | 1.75 GB |
| `claimdesk:day1` | `python:3.12-slim`, multi-stage, non-root, health check | **57.8 MB** | – |

**Result: 456 MB → 57.8 MB compressed, about 87% smaller (≈ 7.9× less to pull on every new node).**
Of the 57.8 MB, about 41 MB is the slim Debian and Python base, 16.5 MB is the installed packages, and under 3 KB is the application code and scripts (from the Docker Hub layer view).

```
$ docker run --rm claimdesk:day1 whoami
appuser
```

The container runs as **`appuser` (UID 10001)**, not `root`.

Registries (the same image, the same digest, in both):
- **Amazon ECR** (used by the cluster): `117676878010.dkr.ecr.us-east-1.amazonaws.com/dev/claimdesk:day1`
- **Docker Hub** (public copy): `gnani20/claimdesk:day1` (https://hub.docker.com/r/gnani20/claimdesk), platform `linux/amd64`

Digest: `sha256:03fb3bb3e0c4b0d88c4da64cf5c248de4fcaddb15df535ff322b5adc74b66d71`

```
$ aws ecr list-images --repository-name dev/claimdesk --region us-east-1
  "imageDigest": "sha256:03fb3bb3e0c4b0d88c4da64cf5c248de4fcaddb15df535ff322b5adc74b66d71",
  "imageTag": "day1"
```

### What was wrong with the starter image

| Problem in the starter Dockerfile | Risk in production |
|---|---|
| Full `python:3.12` base (compilers, headers, many OS packages) | Large image: slow pulls on every new node and a much bigger attack surface (more packages to patch and more CVEs) |
| `COPY . .` | Copies `.git`, tests, Kubernetes files and any local `.env` into the image, which leaks history and possibly secrets |
| Runs as `root` | A bug in the app or a dependency gives an attacker root inside the container |
| No health check | Docker cannot tell a hung process from a healthy one |
| Code copied before `pip install` | Every code change invalidates the cache and reinstalls all packages, so builds are slow |

### What I changed and why

1. **Multi-stage build on a slim base.** Stage 1 (`build`) installs the packages with `pip install --no-cache-dir --prefix=/install`. Stage 2 starts again from a clean `python:3.12-slim` and copies only `/install` into `/usr/local`. Build leftovers and pip's cache never reach the final image.
2. **Only the files the app needs.** `COPY app ./app` and `COPY scripts ./scripts` replace `COPY . .`. A `.dockerignore` also keeps `.git`, `tests/`, `k8s/`, `__pycache__/`, `*.pyc`, `.env`, `.venv/`, `.pytest_cache/`, `requirements-dev.txt`, docs and the Dockerfile itself out of the build context. This makes builds faster and means secrets cannot be copied in by accident.
3. **Non-root user with a fixed UID.** `useradd --create-home --uid 10001 appuser`, then `USER 10001`. A numeric UID lets Kubernetes `securityContext.runAsNonRoot: true` verify the user (it cannot verify a name). The application code stays owned by root, so the running process cannot change its own code.
4. **Health check on `/health`.** It runs every 30s with a 3s timeout, waits 10s after start (`--start-period`) and allows 3 retries. The slim image has no `curl`, so the check uses Python's `urllib`. `docker ps` shows the container as `healthy` or `unhealthy`. (From Day 3, Kubernetes uses its own liveness and readiness probes on `/health` and `/ready`.)
5. **Cache-friendly layer order.** `requirements.txt` is copied and installed before the code, so a code-only change rebuilds in seconds.
6. **Runtime settings.** `PYTHONUNBUFFERED=1` sends logs straight to `docker logs` / `kubectl logs`, and `PYTHONDONTWRITEBYTECODE=1` stops the process from writing `.pyc` files at run time.
7. **Same start command.** `CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]` is kept in exec form, so uvicorn runs as PID 1 and receives `SIGTERM` for a clean shutdown.

### How I verified it

| Check | Command | Result |
|---|---|---|
| Image builds | `docker build -t claimdesk:day1 .` | Built successfully |
| Smaller than before | `docker images` / Docker Hub | 57.8 MB vs 456 MB compressed (−87%) |
| Not root | `docker run --rm claimdesk:day1 whoami` | `appuser` |
| In a registry | `docker push` to ECR and Docker Hub | Pushed to both, digest `sha256:03fb3bb3…6d71` |
| Image contents match the Dockerfile | Docker Hub layer view | Slim base, `COPY /install`, `USER 10001`, `EXPOSE 8000`, `HEALTHCHECK`, uvicorn `CMD` |

---

## Deployment (Steps 3–4)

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

## 2. `kubectl get pods -o wide` before and after deleting one app pod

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

## 3. What happened to the claims when the Postgres pod was deleted, and why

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

## Day 1 checklist

| Done when | Status |
|---|---|
| Image is multi-stage, runs as a non-root user and has a health check | ✅ `python:3.12-slim` two-stage build, `appuser` (UID 10001), `HEALTHCHECK` on `/health` |
| Image is in my registry | ✅ ECR `dev/claimdesk:day1` (and Docker Hub `gnani20/claimdesk:day1`) |
| `kubectl get pods` shows 2 app pods and 1 Postgres pod running | ✅ See the "Before" output above |
| `GET /claims` through port-forward returns the 4 sample claims | ✅ |
| A deleted app pod is replaced without me doing anything | ✅ Replacement created in about 1 second |
| `notes.md` answers the three questions | ✅ Sections 1–3 |
| Work is in my fork on GitHub | ✅ `Dockerfile`, `.dockerignore`, `k8s/app.yaml`, `days/day-01/notes.md` (`config.yaml` not committed: it holds the password) |
