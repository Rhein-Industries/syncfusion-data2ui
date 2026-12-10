# syntax=docker/dockerfile:1

# The demo in one container: a web app and a backend that supplies it with data over gRPC-Web.
# For viewing and trying out, not for production: the server speaks HTTP/1.1 without TLS, accepts
# invented tokens instead of verifying real ones, and keeps everything in memory.
#
#   docker compose up --build        then http://localhost:8080
#
# Without a license key, Syncfusion shows a trial banner. With a key:
#
#   SYNCFUSION_LICENSE=… docker compose up --build
#
# On activation, Syncfusion writes the key into the code that every browser loads. So the key is not
# secret in the finished image. Even so, it does not appear anywhere in the metadata of the image.

# 1. Build the package, then the demo. The demo uses the built package, the way a web app
#    installs it.
FROM node:24-bookworm-slim AS web
WORKDIR /src
# No prompts and no usage data during the build.
ENV CI=true NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG SYNCFUSION_LICENSE=""
RUN if [ -n "$SYNCFUSION_LICENSE" ]; then npx syncfusion-license activate; fi
RUN npm run build:demo

# 2. The example backend. In the container it also serves the finished web app.
FROM python:3.13-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.13 /uv /usr/local/bin/uv
WORKDIR /app
# uv uses the Python of this image and does not download its own.
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY backend/src ./src
RUN uv sync --frozen --no-dev
COPY --from=web /src/dist/demo/browser ./web

ENV WEB_ROOT=/app/web
USER nobody
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["/app/.venv/bin/python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/', timeout=2)"]
# Otherwise open streams hold up the shutdown until Docker kills the container.
CMD ["/app/.venv/bin/uvicorn", "data2ui_backend.container:app", "--host", "0.0.0.0", "--port", "8080", "--timeout-graceful-shutdown", "1"]
