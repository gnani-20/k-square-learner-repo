# Stage 1: build (install Python dependencies)
FROM python:3.12-slim AS build
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /build
# Copy requirements first so this layer is cached until dependencies change
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

# Stage 2: runtime (only what the app needs)
FROM python:3.12-slim
# Unbuffered logs for docker/kubectl logs; no .pyc writes at run time
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app

# Installed packages only, from the build stage
COPY --from=build /install /usr/local

# Non-root user with a fixed UID, so Kubernetes runAsNonRoot can verify it
RUN useradd --create-home --uid 10001 appuser

COPY app ./app
COPY scripts ./scripts

USER 10001

EXPOSE 8000

# Liveness check 
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health', timeout=2)" || exit 1

# Exec form: uvicorn runs as PID 1 and receives SIGTERM for a clean shutdown
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
