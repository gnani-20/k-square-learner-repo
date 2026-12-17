# Day 4 — Kubernetes Application Lifecycle Management (ClaimDesk)

**Trainee:** Tadiparthi Gnaneswar · **Date:** 17 Dec 2026
**Cluster:** self-built kubeadm cluster, Kubernetes v1.30.8 (1 control-plane `kmaster` + 1 worker `kworker1`, containerd 2.2.1, Calico CNI) on AWS EC2, us-east-2
**Images:** `gnani20/claimdesk:v1` and `gnani20/claimdesk:v2` on Docker Hub

## Summary

| Task | Result |
|---|---|
| 1. Build and publish v1 | ✅ Tested with Postgres (GET `[]`, POST **201**, GET returns the claim) and pushed as `gnani20/claimdesk:v1` |
| 2. Build and publish v2 | ✅ `GET /claims` returns the description in lowercase. Tested against the same DB as v1 and pushed as `gnani20/claimdesk:v2` |
| 3. Deploy v1 on Kubernetes | ✅ PostgreSQL + Secrets + Deployment (2 replicas) + NodePort Service. Claim created (**201**) and read back |
| 4. Rolling update v1 → v2 | ✅ Pods replaced one at a time with zero downtime. Lowercase output confirmed and existing records still present |
| 5. Rollback v2 → v1 | ✅ Image back to `v1` and original description format restored |
| 6. Manual scaling | ✅ 2 → 5 (5/5 Running, 5/5 requests HTTP 200) and 5 → 1 (4 Pods terminated, app still HTTP 200) |
| 7. Self-healing | ✅ Deleted Pod replaced by a **new Pod**. Crashed container **restarted in the same Pod** (RESTARTS 0 → 1). App stayed available |

---

## Task 1 — Version 1

v1 is the production image I built on Day 1 (multi-stage, `python:3.12-slim`, non-root UID 10001, HEALTHCHECK). I re-tested it and re-published it under the `v1` tag.

```bash
docker tag gnani20/claimdesk:day1 gnani20/claimdesk:v1

# Local test environment: Postgres + app on a private Docker network
docker network create d4
docker run -d --name d4-db --network d4 \
  -e POSTGRES_USER=claims -e POSTGRES_PASSWORD=<password> -e POSTGRES_DB=claims postgres:16-alpine
docker run -d --name d4-v1 --network d4 -p 8001:8000 \
  -e DATABASE_URL=postgresql://claims:<password>@d4-db:5432/claims gnani20/claimdesk:v1

curl -s localhost:8001/claims                       # -> []
curl -s -X POST localhost:8001/claims -H 'Content-Type: application/json' \
  -d '{"policy_number":"MM-POL-10234","customer_name":"Priya Nair","claim_type":"motor","amount":"45000.00","description":"Car Damaged In A Road Accident"}'   # -> HTTP 201
curl -s localhost:8001/claims                       # -> claim returned, description unchanged

docker push gnani20/claimdesk:v1
```

## Task 2 — Version 2 (lowercase description)

There is one change, in `app/main.py`, and it only affects the `GET /claims` response. The stored data is not modified.

```diff
 @app.get("/claims", response_model=list[Claim])
 def list_claims(limit: int = 50):
     with get_conn() as conn:
-        return conn.execute("SELECT * FROM claims ORDER BY id DESC LIMIT %s", (limit,)).fetchall()
+        rows = conn.execute("SELECT * FROM claims ORDER BY id DESC LIMIT %s", (limit,)).fetchall()
+    # v2 change: return the claim description in lowercase
+    return [{**row, "description": (row["description"] or "").lower()} for row in rows]
```

```bash
docker build -t gnani20/claimdesk:v2 .
docker run -d --name d4-v2 --network d4 -p 8002:8000 -e DATABASE_URL=... gnani20/claimdesk:v2
curl -s localhost:8001/claims   # v1: "Car Damaged In A Road Accident"
curl -s localhost:8002/claims   # v2: "car damaged in a road accident"   <- same row, same DB
docker push gnani20/claimdesk:v2
```

| Tag | Local image digest | Behaviour (verified) |
|---|---|---|
| `v1` | `sha256:03fb3bb3e0c4…` | Description in its original format |
| `v2` | `sha256:1c4148c7445d…` | Description in lowercase |

## Task 3 — Deploy v1 on Kubernetes

- PostgreSQL runs from `postgres.yaml`: Secret `postgres-secret`, a Deployment with a `pg_isready` readiness probe and CPU/memory limits, and a ClusterIP Service `postgres`.
- The app reads its connection string from Secret `claimdesk-secret` (key `DATABASE_URL`), so no credentials are in the manifest.

`claimdesk.yaml` contains:
- **Deployment:** 2 replicas, `RollingUpdate` with `maxSurge: 1` / `maxUnavailable: 0`, readiness probe on `/ready`, liveness probe on `/health`, and resource requests and limits.
- **Service:** `claimdesk-svc`, a NodePort (`80 → 8000`, nodePort 30081).

```bash
kubectl apply -f postgres.yaml
kubectl create secret generic claimdesk-secret \
  --from-literal=DATABASE_URL='postgresql://postgres:<password>@postgres:5432/claimdesk' \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -f claimdesk.yaml
kubectl rollout status deployment/claimdesk          # successfully rolled out (2/2)
kubectl get deploy,rs,svc,pods -l app=claimdesk -o wide

URL=http://<worker-node-ip>:30081
curl -X POST $URL/claims -H 'Content-Type: application/json' \
  -d '{"policy_number":"MM-POL-40404","customer_name":"Anita Rao","claim_type":"property","amount":"78000.00","description":"Water Leak Damaged The KITCHEN Ceiling"}'   # HTTP 201, id 2
curl $URL/claims                                     # both claims, original format
```

The app validates its input. My first POST used `claim_type: "home"` and was rejected with **HTTP 422**, because the allowed values are motor, health, property and travel. Bad data is refused at the API, before it reaches the database.

## Task 4 — Rolling update v1 → v2

```bash
kubectl set image deployment/claimdesk claimdesk=gnani20/claimdesk:v2
kubectl annotate deployment/claimdesk kubernetes.io/change-cause='v2 - description returned in lowercase' --overwrite
kubectl rollout status deployment/claimdesk
kubectl get rs -l app=claimdesk -o wide
kubectl describe deployment claimdesk                # ScalingReplicaSet events
curl $URL/claims
```

**What Kubernetes did (from the events and a `kubectl get pods -w` capture):**
1. It created a new ReplicaSet (`…75765885fd`, image v2) next to the old one (`…5c5f65c969`, image v1).
2. Because `maxUnavailable: 0`, it first scaled the new ReplicaSet up to 1. Only after that Pod passed its readiness probe did it scale the old ReplicaSet down from 2 to 1.
3. It repeated this until the new ReplicaSet had 2 Pods and the old one had 0. At least 2 ready Pods served traffic throughout.
4. The old ReplicaSet was kept with 0 replicas. That is what makes a rollback possible.

**Result:** `GET /claims` returned `"water leak damaged the kitchen ceiling"` and `"car damaged in a road accident"`, so the descriptions were lowercase. Both existing claims (id 1 and id 2) were still present, because the data lives in PostgreSQL and not in the app Pods.

## Task 5 — Rollback v2 → v1

```bash
kubectl rollout history deployment/claimdesk         # 1 = v1, 2 = v2
kubectl rollout undo deployment/claimdesk --to-revision=1
kubectl rollout status deployment/claimdesk
kubectl rollout history deployment/claimdesk         # now 2 = v2, 3 = v1
kubectl get deployment claimdesk -o jsonpath='{.spec.template.spec.containers[0].image}'   # gnani20/claimdesk:v1
curl $URL/claims                                     # "Water Leak Damaged The KITCHEN Ceiling" (original format)
```

**Observation:**
- The rollback is itself a rolling update. Kubernetes scaled the old v1 ReplicaSet (`…5c5f65c969`) back up and scaled v2 down to 0. It reused the existing ReplicaSet instead of creating a new one.
- In the revision history, revision 1 is renumbered as **revision 3**. The restored template becomes the newest revision, so `rollout undo` can always go back again.

## Task 6 — Manual scaling

```bash
kubectl scale deployment/claimdesk --replicas=5
kubectl get pods -l app=claimdesk -o wide            # 5/5 Running
kubectl get endpoints claimdesk-svc                  # 5 Pod IPs behind the Service
for i in 1 2 3 4 5; do curl -s -o /dev/null -w "%{http_code}\n" $URL/claims; done   # 200 x5

kubectl scale deployment/claimdesk --replicas=1
kubectl get pods -l app=claimdesk                    # 1 Pod left
curl -s -o /dev/null -w "%{http_code}\n" $URL/claims # 200
```

**Observation:**
- Scaling changes only the replica count of the **current** ReplicaSet. No new revision is created, unlike a template change.
- When scaling up, the new Pods were added to the Service endpoints only after their readiness probe passed.
- When scaling down, the ReplicaSet controller chose 4 Pods to terminate. It removed them from the endpoints first and then shut them down gracefully, so the app kept answering throughout.

## Task 7 — Self-healing

```bash
kubectl scale deployment/claimdesk --replicas=3

# (a) Delete a Pod
kubectl delete pod claimdesk-5c5f65c969-hn8jg
kubectl get pods -l app=claimdesk                    # new Pod claimdesk-5c5f65c969-qlc4d created
kubectl get events --field-selector reason=SuccessfulCreate

# (b) Crash a container (ENABLE_CRASH_ENDPOINT=true is set in the Deployment)
curl -X POST http://<pod-ip>:8000/admin/crash        # process exits with code 1
kubectl get pods -l app=claimdesk                    # same Pod name, RESTARTS 0 -> 1
kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[0].lastState.terminated}'   # reason Error, exitCode 1
curl -s -o /dev/null -w "%{http_code}\n" $URL/claims # 200
```

| | Pod deleted | Container crashed |
|---|---|---|
| Who fixes it | **ReplicaSet controller** (control plane) | **kubelet** on the node |
| What happens | A brand-new Pod (new name, new IP) is created to get back to 3 replicas | The same Pod stays. Its container is restarted in place, and the restart count goes up |
| Why | The desired state (3 replicas) no longer matches the actual state (2) | `restartPolicy: Always`: the container exited with code 1 |
| Evidence | `hn8jg` deleted, then `qlc4d` created | `qlc4d` shows `RESTARTS 1`, last state `Error`, `exitCode=1` |

In both cases, the app kept answering HTTP 200 and no manual action was needed.

## One problem I hit

- **What happened:** during the local Docker test, I started the v1 and v2 containers at the same moment against a fresh database. v2 crashed at startup with `UniqueViolation … claims_id_seq`.
- **Cause:** both apps ran `CREATE TABLE IF NOT EXISTS` at the same time, and Postgres rejected the second one.
- **Fix:** starting v2 again fixed it, because the table already existed by then.
- **Kubernetes lesson:** the same race can happen when several replicas start against an empty database. The kubelet's restart behaviour (Task 7) recovers from it automatically. A proper fix would be to run the schema migration once, as an init step or a Job, instead of in every replica.

A second issue was caught by testing rather than by assumption. My first v2 build returned exactly the same output as v1. Comparing v1 and v2 against the same database exposed it straight away. The code edit had not been applied, because it expected a different indentation. I fixed the edit, checked the diff and the Python syntax, rebuilt, and only then pushed v2. **Lesson:** verify an image's behaviour before publishing it. A successful `docker build` proves nothing about the change.

## Key learnings

- **Deployment → ReplicaSet → Pod:** a Deployment never manages Pods directly. Every template change (image, env) creates a new ReplicaSet, and the old ones are kept for rollback. Scaling changes only the replica count and creates no new revision.
- **Readiness controls traffic:** with `maxUnavailable: 0` and a readiness probe, a rolling update never drops below the desired capacity. A Pod receives traffic only once it reports ready.
- **Stateless app, stateful database:** because claims live in PostgreSQL, Pods can be replaced, scaled or rolled back freely without data loss.
- **Two layers of self-healing:** the control plane replaces missing Pods, and the kubelet restarts failed containers.
- **Change-cause annotations** make `kubectl rollout history` readable, which matters when someone has to pick a revision to roll back to under pressure.

## How I used AI

I used an AI assistant as a pair operator:
- It ran the steps in my terminals and helped me read the outputs.
- It helped diagnose the startup race, the HTTP 422 validation error and the v2 edit that hadn't been applied.
- It helped draft this report.

I checked every result against the actual command output and the screenshots, and I can explain each step myself.

## Screenshots (in `screenshots/`)

| # | File | Shows |
|---|---|---|
| 1 | `01-dockerhub-v1-v2-tags.jpg` | Docker Hub repository with both `v1` and `v2` tags |
| 2 | `02-docker-test-v1-vs-v2-lowercase.jpg` | v2 code diff and v1 vs v2 API responses side by side |
| 3 | `03-docker-push-digests.png` | Push of v1 and v2 with image digests |
| 4 | `04-k8s-deploy-v1-2-replicas.jpg` | v1 Deployment 2/2, ReplicaSet, NodePort Service |
| 5 | `05-k8s-v1-post-and-get.jpg` | Claim created (201) and retrieved on v1 |
| 6 | `06-rolling-update-v1-to-v2.jpg` | Rollout status, two ReplicaSets, ScalingReplicaSet events |
| 7 | `07-rolling-update-pod-watch-v2-lowercase.jpg` | Pod-by-Pod replacement and lowercase v2 response |
| 8 | `08-rollback-v2-to-v1.jpg` | Revision history, rollback, image v1, original format |
| 9 | `09-scale-up-2-to-5.jpg` | 5/5 Pods, 5 endpoints, 5 × HTTP 200 |
| 10 | `10-scale-down-5-to-1.jpg` | Scaled down to 1, app still HTTP 200 |
| 11 | `11-self-healing-pod-delete.jpg` | Deleted Pod replaced by a new Pod |
| 12 | `12-self-healing-container-crash.jpg` | Container crash, restart in the same Pod, app still up |
