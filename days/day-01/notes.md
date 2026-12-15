# Day 1 notes: running ClaimDesk the way production runs

**Client:** Meridian Mutual (Ramesh Iyer, IT head)
**Goal:** turn the "works on my laptop" ClaimDesk image into one that is safe, small and observable enough to run every day for 40 claims handlers.
**Scope:** a production-ready container image for ClaimDesk (Day 1, steps 1–2): measure the starter image, rebuild it to production standards, verify it, and publish it to a registry.
**Environment:** AWS EC2 (`t3.micro`, us-east-1) with Docker, used in place of the GCP `fde-vm`, with Docker Hub as the registry. The image is cloud-neutral: the same image runs on GKE, EKS or any Docker host, and only the registry address changes.

---

## 1. Image size before and after, and the user it runs as

### Measurements

| Image | Build | CONTENT SIZE (compressed) | DISK USAGE (unpacked) |
|---|---|---|---|
| `claimdesk:before` | `python:3.12` (full), single stage, `COPY . .`, runs as root | **456 MB** | 1.75 GB |
| `claimdesk:day1` | `python:3.12-slim`, multi-stage, non-root, health check | **57.8 MB** | 252 MB |

**Result: 456 MB → 57.8 MB compressed (about 87% smaller, ≈ 7.9× less to pull on every new node), and 1.75 GB → 252 MB on disk (about 86% smaller).**
Of the 57.8 MB, about 41 MB is the slim Debian and Python base, 16.5 MB is the installed packages, and under 3 KB is the application code and scripts (from the Docker Hub layer view).

```
$ docker run --rm claimdesk:day1 whoami
appuser
```

The container runs as **`appuser` (UID 10001)**, not `root`.

Registry: pushed to Docker Hub as **`gnani20/claimdesk:day1`** (https://hub.docker.com/r/gnani20/claimdesk), platform `linux/amd64`
Digest: `sha256:03fb3bb3e0c4b0d88c4da64cf5c248de4fcaddb15df535ff322b5adc74b66d71`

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
| In a registry | `docker push gnani20/claimdesk:day1` | Pushed, digest `sha256:03fb3bb3…6d71` |
| Image contents match the Dockerfile | Docker Hub layer view | Slim base, `COPY /install`, `USER 10001`, `EXPOSE 8000`, `HEALTHCHECK`, uvicorn `CMD` |

---

## Outcome

ClaimDesk now ships as a small, hardened, self-checking image that any production platform (GKE, EKS or plain Docker) can run unchanged:

- **Smaller and faster to deploy:** 87% less to download on every new node, so scale-out and recovery are quicker.
- **Safer:** no compilers or build tools in the final image, no root user, and no way for `.git`, tests or `.env` secrets to end up inside.
- **Observable:** Docker reports the container's health from `/health`, the same endpoint Kubernetes probes use.
- **Traceable:** the exact image is identified by its digest (`sha256:03fb3bb3…6d71`), so every environment runs exactly what was tested.

## Checklist

| Done when | Status |
|---|---|
| Starter image measured before any change | ✅ `claimdesk:before`: 456 MB compressed, 1.75 GB on disk |
| Small base image and multi-stage build | ✅ `python:3.12-slim`, `build` stage and runtime stage |
| Only the needed files are copied (`.dockerignore`) | ✅ `COPY app` and `COPY scripts` only; `.dockerignore` excludes `.git`, `tests/`, `k8s/`, caches and `.env` |
| Runs as a non-root user | ✅ `whoami` → `appuser` (UID 10001) |
| Docker can tell if the app is alive | ✅ `HEALTHCHECK` calls `/health` |
| Image is in a registry | ✅ `gnani20/claimdesk:day1`, digest `sha256:03fb3bb3…6d71` |
| Work is in my fork on GitHub | ✅ `claims-app/Dockerfile`, `claims-app/.dockerignore`, `days/day-01/notes.md` |
