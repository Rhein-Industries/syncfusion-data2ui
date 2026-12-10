# syntax=docker/dockerfile:1

# Die Demo in einem Container: eine Web-App und ein Backend, das ihr die Daten per gRPC-Web liefert.
# Zum Ansehen und Ausprobieren, nicht für den Betrieb: Der Server spricht HTTP/1.1 ohne TLS, prüft
# keine Anmeldung und hält alles im Arbeitsspeicher.
#
#   docker compose up --build        danach http://localhost:8080
#
# Ohne Lizenzschlüssel zeigt Syncfusion ein Testbanner. Mit Schlüssel:
#
#   SYNCFUSION_LICENSE=… docker compose up --build
#
# Syncfusion schreibt den Schlüssel beim Aktivieren in den Code, den jeder Browser lädt. Geheim ist er
# im fertigen Image also nicht; in den Angaben zum Image steht er trotzdem nirgends.

# 1. Das Paket bauen, dann die Demo. Die Demo nutzt dabei das gebaute Paket,
#    wie eine Web-App es installiert.
FROM node:24-bookworm-slim AS web
WORKDIR /src
# Keine Rückfragen und keine Nutzungsdaten während des Builds.
ENV CI=true NG_CLI_ANALYTICS=false
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG SYNCFUSION_LICENSE=""
RUN if [ -n "$SYNCFUSION_LICENSE" ]; then npx syncfusion-license activate; fi
RUN npm run build:demo

# 2. Das Beispiel-Backend. Im Container liefert es auch die fertige Web-App aus.
FROM python:3.13-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.13 /uv /usr/local/bin/uv
WORKDIR /app
# uv nimmt das Python dieses Images und lädt kein eigenes.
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
# Offene Streams halten das Beenden sonst auf, bis Docker den Container abschiesst.
CMD ["/app/.venv/bin/uvicorn", "data2ui_backend.container:app", "--host", "0.0.0.0", "--port", "8080", "--timeout-graceful-shutdown", "1"]
