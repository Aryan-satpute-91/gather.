FROM node:24-bookworm-slim AS frontend

WORKDIR /build
COPY package.json package-lock.json ./
COPY web/package.json web/package.json
RUN npm ci --no-audit --no-fund
COPY web/ web/
ARG VITE_TURNSTILE_SITE_KEY
RUN npm run build

FROM python:3.14-slim-bookworm

WORKDIR /app
ENV APP_ENV=production \
    PYTHONUNBUFFERED=1
COPY api/requirements.txt api/requirements.txt
RUN python -m pip install --no-cache-dir -r api/requirements.txt
COPY api/ api/
COPY --from=frontend /build/web/dist web/dist

CMD ["sh", "-c", "exec python -m uvicorn api.production:create_site --factory --host 0.0.0.0 --port \"${PORT:-8000}\" --no-proxy-headers"]
