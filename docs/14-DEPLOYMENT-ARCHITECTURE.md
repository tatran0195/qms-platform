# 14 — Deployment Architecture

## 14.1 Overview

The QMS Platform deploys as a **containerized application** using Docker, with separate containers for the frontend, backend API, PostgreSQL database, and supporting services. The architecture supports both development and production environments.

---

## 14.2 Development Environment

> ⚠️ **Version note**: image tags below reflect the original SAD baseline (PostgreSQL 16). See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.7 for the case to move to `postgres:18-alpine`, and §17.5–17.6 for required Hono/Socket.IO version pins before this compose file is used for anything beyond local dev.

```
┌─────────────────────────────────────────────────────┐
│                    Docker Compose                    │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │   Frontend   │  │  Backend     │  │PostgreSQL │  │
│  │   (Vite)     │◄─┤  (HonoJS)   │  │   :5432   │  │
│  │   :5173      │  │  :3000       │  │           │  │
│  └──────────────┘  └──────┬───────┘  └─────┬─────┘  │
│                           │                │         │
│  ┌──────────────┐  ┌──────▼───────┐  ┌─────▼─────┐  │
│  │  Redis       │  │  Socket.IO   │  │ pgAdmin   │  │
│  │  (Optional)  │  │  (built-in)  │  │ :8080     │  │
│  │  :6379       │  │              │  │           │  │
│  └──────────────┘  └──────────────┘  └───────────┘  │
└─────────────────────────────────────────────────────┘
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:18-alpine  # was postgres:16-alpine — see 17-DEPENDENCY-AUDIT.md §17.7 before changing; validate uuid-ossp/pgcrypto extensions in staging first
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: qms_user
      POSTGRES_PASSWORD: qms_password_dev
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./database/migrations:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U qms_user"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build:
      context: .
      dockerfile: docker/Dockerfile.api
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://qms_user:qms_password_dev@postgres:5432/qms
      JWT_SECRET: dev-secret-change-in-production
      FRONTEND_URL: http://localhost:5173
      STORAGE_PATH: /app/storage
      LOG_LEVEL: debug
      AUDIT_SECRET_KEY: dev-audit-secret
    ports:
      - "3000:3000"
    volumes:
      - ./apps/api/src:/app/src
      - ./storage:/app/storage
    depends_on:
      postgres:
        condition: service_healthy

  web:
    build:
      context: .
      dockerfile: docker/Dockerfile.web
    environment:
      VITE_API_URL: http://localhost:3000
    ports:
      - "5173:5173"
    volumes:
      - ./apps/web/src:/app/src
    depends_on:
      - api

  pgadmin:
    image: dpage/pgadmin4
    environment:
      PGADMIN_DEFAULT_EMAIL: admin@qms.local
      PGADMIN_DEFAULT_PASSWORD: admin
    ports:
      - "8080:80"
    depends_on:
      - postgres

volumes:
  pgdata:
```

---

## 14.3 Production Architecture

```
                          ┌─────────────────┐
                          │   Load Balancer │
                          │  (nginx/ALB)    │
                          │   :443 (HTTPS)  │
                          └────────┬────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │                             │
              ┌─────▼─────┐               ┌──────▼──────┐
              │  Nginx    │               │  Nginx      │
              │  (Static  │               │  (API       │
              │   Files)  │               │   Proxy)    │
              │           │               │             │
              └─────┬─────┘               └──────┬──────┘
                    │                            │
              ┌─────▼─────┐               ┌──────▼──────┐
              │  React    │               │  HonoJS     │
              │  (Built)  │               │  API Server │
              │           │               │  (Cluster)  │
              └───────────┘               └──────┬──────┘
                                                 │
                                    ┌────────────┴────────────┐
                                    │                         │
                              ┌─────▼─────┐           ┌──────▼──────┐
                              │PostgreSQL │           │  File       │
                              │ Primary   │           │  Storage    │
                              │           │           │  (Volume)   │
                              └─────┬─────┘           └─────────────┘
                                    │
                              ┌─────▼─────┐
                              │PostgreSQL │
                              │  Replica  │
                              │(Read-only)│
                              └───────────┘
```

### Production Docker Compose

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  postgres-primary:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata-primary:/var/lib/postgresql/data
      - ./database/migrations:/docker-entrypoint-initdb.d
    networks:
      - qms-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 2G
        reservations:
          memory: 1G

  postgres-replica:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata-replica:/var/lib/postgresql/data
    networks:
      - qms-net
    depends_on:
      postgres-primary:
        condition: service_healthy
    deploy:
      resources:
        limits:
          memory: 2G

  api:
    build:
      context: .
      dockerfile: docker/Dockerfile.api.prod
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres-primary:5432/qms
      READ_DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres-replica:5432/qms
      JWT_SECRET: ${JWT_SECRET}
      JWT_EXPIRY: ${JWT_EXPIRY:-24h}
      FRONTEND_URL: ${FRONTEND_URL}
      STORAGE_PATH: /app/storage
      LOG_LEVEL: ${LOG_LEVEL:-info}
      AUDIT_SECRET_KEY: ${AUDIT_SECRET_KEY}
      REDIS_URL: ${REDIS_URL}
    volumes:
      - storage-data:/app/storage
    networks:
      - qms-net
    depends_on:
      postgres-primary:
        condition: service_healthy
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 1G
        reservations:
          memory: 512M
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3

  web:
    build:
      context: .
      dockerfile: docker/Dockerfile.web.prod
    environment:
      VITE_API_URL: ${API_URL}
    networks:
      - qms-net
    depends_on:
      - api
    deploy:
      resources:
        limits:
          memory: 256M

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./docker/nginx/ssl:/etc/nginx/ssl
      - ./apps/web/dist:/usr/share/nginx/html
    networks:
      - qms-net
    depends_on:
      - web
      - api
    deploy:
      resources:
        limits:
          memory: 256M

  redis:
    image: redis:7-alpine
    volumes:
      - redis-data:/data
    networks:
      - qms-net
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  pgdata-primary:
  pgdata-replica:
  storage-data:
  redis-data:

networks:
  qms-net:
    driver: bridge
```

---

## 14.4 Nginx Configuration

```nginx
# docker/nginx/nginx.conf
upstream api_backend {
    server api:3000;
}

server {
    listen 80;
    server_name qms.company.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name qms.company.com;

    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    # Static files (React build)
    location / {
        root /usr/share/nginx/html;
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://api_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # WebSocket support for Socket.IO
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    # Socket.IO
    location /socket.io/ {
        proxy_pass http://api_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # File downloads
    location /files/ {
        alias /app/storage/;
        autoindex off;
    }

    # Deny access to hidden files
    location ~ /\. {
        deny all;
    }
}
```

---

## 14.5 Production Dockerfiles

### API Dockerfile

```dockerfile
# docker/Dockerfile.api.prod
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared-types/package.json ./packages/shared-types/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source
COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY packages/shared-types/src ./packages/shared-types/src
COPY packages/shared-types/tsconfig.json ./packages/shared-types/tsconfig.json

# Build
RUN pnpm --filter @qms/api build

# Runtime stage
FROM node:20-alpine AS runtime

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy built files
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules

# Create storage directory
RUN mkdir -p /app/storage

# Non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs
USER nodejs

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

### Frontend Dockerfile

```dockerfile
# docker/Dockerfile.web.prod
FROM node:20-alpine AS builder

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/
COPY packages/shared-types/package.json ./packages/shared-types/

RUN pnpm install --frozen-lockfile

COPY apps/web/src ./apps/web/src
COPY apps/web/public ./apps/web/public
COPY apps/web/vite.config.ts ./apps/web/vite.config.ts
COPY apps/web/tsconfig.json ./apps/web/tsconfig.json
COPY apps/web/index.html ./apps/web/index.html
COPY packages/shared-types/src ./packages/shared-types/src
COPY packages/shared-types/tsconfig.json ./packages/shared-types/tsconfig.json

RUN pnpm --filter @qms/web build

# Runtime stage
FROM nginx:alpine

COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY docker/nginx/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

---

## 14.6 Kubernetes Deployment (Optional)

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: qms-api
  labels:
    app: qms-api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: qms-api
  template:
    metadata:
      labels:
        app: qms-api
    spec:
      containers:
        - name: api
          image: qms-api:latest
          ports:
            - containerPort: 3000
          env:
            - name: NODE_ENV
              value: "production"
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: qms-secrets
                  key: database-url
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: qms-secrets
                  key: jwt-secret
          resources:
            requests:
              memory: "256Mi"
              cpu: "250m"
            limits:
              memory: "512Mi"
              cpu: "500m"
          livenessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 30
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /health
              port: 3000
            initialDelaySeconds: 10
            periodSeconds: 5

---
apiVersion: v1
kind: Service
metadata:
  name: qms-api-service
spec:
  selector:
    app: qms-api
  ports:
    - port: 80
      targetPort: 3000
  type: ClusterIP

---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: qms-ingress
  annotations:
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
spec:
  ingressClassName: nginx
  tls:
    - hosts:
        - qms.company.com
      secretName: qms-tls
  rules:
    - host: qms.company.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: qms-api-service
                port:
                  number: 80
          - path: /
            pathType: Prefix
            backend:
              service:
                name: qms-web-service
                port:
                  number: 80
```

---

## 14.7 Environment Variables

```bash
# .env.example
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://qms_user:qms_password@localhost:5432/qms
DATABASE_POOL_SIZE=10
READ_DATABASE_URL=postgresql://qms_user:qms_password@localhost:5432/qms_read

# JWT
JWT_SECRET=your-jwt-secret-here
JWT_EXPIRY=24h

# Frontend
FRONTEND_URL=http://localhost:5173
VITE_API_URL=http://localhost:3000

# Storage
STORAGE_PATH=./storage
MAX_FILE_SIZE_MB=50

# Redis (optional)
REDIS_URL=redis://localhost:6379

# Email (optional)
SMTP_HOST=smtp.company.com
SMTP_PORT=587
SMTP_USER=notifications@company.com
SMTP_PASS=your-smtp-password

# Audit
AUDIT_SECRET_KEY=your-audit-secret-key-here

# Logging
LOG_LEVEL=info
LOG_FORMAT=json

# Socket.IO
SOCKET_CORS_ORIGIN=http://localhost:5173
```

---

## 14.8 CI/CD Pipeline

> ⚠️ **Dependency monitoring**: per [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.9, add Dependabot or Renovate configuration alongside this pipeline, with priority alerting on `hono` and `socket.io` security advisories specifically — both are load-bearing for auth, CORS, and the real-time layer, and both have had recent CVE-relevant releases. A minimal `.github/dependabot.yml` watching the `npm` ecosystem on a weekly schedule is sufficient as a starting point; escalate to immediate-alert mode for security advisories once available.

```yaml
# .github/workflows/ci-cd.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm lint

  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: qms_test
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_password
        ports:
          - 5432:5432
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm test
        env:
          DATABASE_URL: postgresql://test_user:test_password@localhost:5432/qms_test

  build:
    needs: [lint, test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm build
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: |
            apps/api/dist
            apps/web/dist

  deploy-staging:
    needs: build
    if: github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          # Deploy to staging environment
          echo "Deploying to staging..."

  deploy-production:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          # Deploy to production
          echo "Deploying to production..."
```

---

## 14.9 Monitoring & Observability

```typescript
// infrastructure/monitoring/health.ts
import { Hono } from 'hono';

export const healthRoutes = new Hono();

healthRoutes.get('/health', async (ctx) => {
  const checks = {
    database: await checkDatabase(),
    storage: await checkStorage(),
    memory: process.memoryUsage(),
    uptime: process.uptime(),
  };

  const isHealthy = checks.database.healthy && checks.storage.healthy;

  return ctx.json({
    status: isHealthy ? 'healthy' : 'unhealthy',
    checks,
    timestamp: new Date().toISOString(),
  }, isHealthy ? 200 : 503);
});

healthRoutes.get('/ready', async (ctx) => {
  // Readiness check for Kubernetes
  const dbReady = await checkDatabase();
  return ctx.json({
    status: dbReady.healthy ? 'ready' : 'not_ready',
  }, dbReady.healthy ? 200 : 503);
});

healthRoutes.get('/metrics', async (ctx) => {
  // Prometheus metrics
  return ctx.json({
    active_connections: getActiveConnections(),
    requests_per_second: getRPS(),
    average_response_time: getAvgResponseTime(),
    error_rate: getErrorRate(),
  });
});
```

---

## 14.10 Backup & Disaster Recovery

```bash
#!/bin/bash
# scripts/backup.sh

set -e

BACKUP_DIR="/backups/qms/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "=== Starting QMS Backup ==="
echo "Timestamp: $(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# 1. Database backup
echo "Backing up database..."
pg_dump -h ${DB_HOST} -U ${DB_USER} -d qms -F c -f "$BACKUP_DIR/database.dump"

# 2. Storage backup
echo "Backing up storage..."
tar -czf "$BACKUP_DIR/storage.tar.gz" -C /app/storage .

# 3. Configuration backup
echo "Backing up configuration..."
cp .env.production "$BACKUP_DIR/env.backup"

# 4. Upload to remote storage (S3-compatible)
echo "Uploading to remote storage..."
aws s3 sync "$BACKUP_DIR" "s3://${S3_BUCKET}/backups/$(date +%Y%m%d_%H%M%S)/"

# 5. Clean old backups (keep last 30 days)
echo "Cleaning old backups..."
find /backups/qms -type d -mtime +30 -exec rm -rf {} \;

echo "=== Backup Complete ==="
```
