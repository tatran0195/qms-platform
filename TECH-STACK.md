# QMS Platform — Complete Tech Stack & Techniques

**Date Verified:** 2026-06-21  
**Constraint:** All packages are free for commercial use (MIT / Apache-2.0 / BSD-2-Clause / BSD-3-Clause / 0BSD)  
**Infrastructure:** Podman (daemonless, rootless) replaces Docker

---

## 0. Infrastructure & Runtime

| Component | Technology | Version | License | Purpose |
|---|---|---|---|---|
| **Container Runtime** | Podman | **5.8.3** | Apache-2.0 | Daemonless, rootless container engine |
| **Image Builder** | Buildah | **1.39.x** (bundled with Podman 5.8) | Apache-2.0 | OCI image builds (`podman build`) |
| **Image Registry** | Skopeo | **1.18.x** (bundled with Podman 5.8) | Apache-2.0 | Image inspection, copy between registries |
| **Compose** | Podman Compose | **built-in** (`podman compose`) | GPL-2.0 (Podman itself is Apache-2.0) | Multi-container orchestration (YAML-compatible with Docker Compose v3.8) |
| **Node.js** | Node.js 22 LTS | **22.18.0+** | MIT | Server runtime (Active LTS until May 2027) |
| **Database** | PostgreSQL | **18.4** | PostgreSQL License (BSD-like) | Primary data store with RLS |
| **Cache / Queue** | Redis | **7.4.x** (via `redis:7-alpine` image) | BSD-3-Clause | Pub/Sub, caching, BullMQ backend |
| **Reverse Proxy** | Nginx | **1.27.x** (via `nginx:alpine` image) | BSD-2-Clause | SSL termination, static files, WebSocket proxy |
| **CI/CD** | GitHub Actions | N/A | Free for public/private repos | Build, test, deploy pipeline |
| **Migration Tool** | dbmate | **2.29.3** | MIT | SQL-first database migrations |

---

## 1. Backend — Core

| Package | Version | License | Purpose |
|---|---|---|---|
| **hono** | **^4.12.26** | MIT | HTTP framework — must pin ≥4.12.x for CORS/JWT CVE fixes |
| **@hono/node-server** | **^2.0.5** | MIT | Node.js adapter for Hono (v2 = 2.3x faster body parsing) |
| **@hono/zod-validator** | **^0.5.0** | MIT | Zod validation middleware for Hono routes |
| **typescript** | **~6.0.3** | Apache-2.0 | Type system (strict mode default in v6) |
| **tsx** | **^4.19.0** | MIT | TypeScript execution for dev scripts (`tsx scripts/migrate.ts`) |
| **zod** | **^4.4.3** | MIT | Schema validation, env config, API input validation |
| **kysely** | **^0.29.2** | MIT | Type-safe SQL query builder (replaces raw SQL interpolation) |
| **pg** | **^8.20.0** | MIT | PostgreSQL client (node-postgres) — Kysely's dialect driver |
| **pg-query-stream** | **^4.14.0** | MIT | Streaming query results for large exports |
| **@types/pg** | **^8.11.0** | MIT | TypeScript definitions for pg |

---

## 2. Backend — Auth & Security

| Package | Version | License | Purpose |
|---|---|---|---|
| **hono** (built-in JWT helper) | ≥4.12.26 | MIT | JWT sign/verify (uses `hono/utils/jwt`) |
| **csrf-csrf** | **^4.0.3** | MIT | Double-submit cookie CSRF protection for httpOnly auth cookies |
| **bcryptjs** | **^2.4.3** | 0BSD | Password hashing (pure JS, no native deps) |
| **uuid** | **^11.1.0** | MIT | UUID v4 generation for primary keys |
| **crypto** (Node.js built-in) | N/A | N/A | HMAC-SHA256 for audit log integrity signing |

---

## 3. Backend — Real-Time & Events

| Package | Version | License | Purpose |
|---|---|---|---|
| **socket.io** | **^4.8.3** | MIT | WebSocket server — must pin patched 4.8.x for CVE-2026-33151 |
| **bullmq** | **^5.78.0** | MIT | Redis-backed job queue for background tasks (email, reports, retry) |
| **ioredis** | **^5.10.1** | MIT | Redis client for Pub/Sub, BullMQ, caching |

---

## 4. Backend — DI & Architecture

| Package | Version | License | Purpose |
|---|---|---|---|
| **tsyringe** | **^4.8.0** | MIT | Lightweight dependency injection via TypeScript decorators |

> **Note:** tsyringe v4.x requires `experimentalDecorators` and `emitDecoratorMetadata` in `tsconfig.json`. For teams that prefer a non-decorator approach, **Awilix** (`^10.0.3`, MIT) is an alternative with factory-function DI.

---

## 5. Backend — Utilities

| Package | Version | License | Purpose |
|---|---|---|---|
| **diff** | **^7.0.0** | MIT | Text diff computation for document version comparison |
| **nodemailer** | **^7.0.0** | MIT-0 | SMTP email sending for notifications |

---

## 6. Frontend — Core

| Package | Version | License | Purpose |
|---|---|---|---|
| **react** | **^19.2.7** | MIT | UI library — must pin ≥19.2.0 for Mantine v9 peer dependency |
| **react-dom** | **^19.2.7** | MIT | React DOM renderer |
| **vite** | **^8.0.16** | MIT | Build tool and dev server |
| **typescript** | **~6.0.3** | Apache-2.0 | Type system (aligned with backend) |
| **@vitejs/plugin-react** | **^4.5.0** | MIT | Vite React plugin (Fast Refresh) |

---

## 7. Frontend — UI Framework (Mantine v9)

All `@mantine/*` packages must share the same version:

| Package | Version | License | Purpose |
|---|---|---|---|
| **@mantine/core** | **^9.3.2** | MIT | Core component library (requires React ≥19.2) |
| **@mantine/hooks** | **^9.3.2** | MIT | Custom React hooks |
| **@mantine/notifications** | **^9.3.2** | MIT | Toast notification system |
| **@mantine/form** | **^9.3.2** | MIT | Form management with Zod integration |
| **@mantine/dates** | **^9.3.2** | MIT | Date/time picker components |
| **@mantine/modals** | **^9.3.2** | MIT | Modal management |
| **@mantine/dropzone** | **^9.3.2** | MIT | File upload dropzone |
| **@mantine/tiptap** | **^9.3.2** | MIT | Rich text editor (requires Tiptap 3+) |
| **@mantine/charts** | **^9.3.2** | MIT | Chart components (requires Recharts 3+) |
| **postcss** | **^8.5.0** | MIT | Required by Mantine for CSS processing |
| **postcss-preset-mantine** | **^1.17.0** | MIT | Mantine PostCSS preset |
| **postcss-simple-vars** | **^7.0.1** | MIT | CSS variable support for Mantine theming |

---

## 8. Frontend — Routing & State

| Package | Version | License | Purpose |
|---|---|---|---|
| **react-router** | **^7.18.0** | MIT | Routing — stay on v7 line, do NOT adopt v8 yet |
| **@tanstack/react-query** | **^5.101.0** | MIT | Server state management (caching, refetching, mutations) |
| **@tanstack/react-query-devtools** | **^5.101.0** | MIT | Query devtools (dev only) |
| **react-hook-form** | **^7.57.0** | MIT | Form state management |
| **@hookform/resolvers** | **^5.4.0** | MIT | Zod resolver for React Hook Form (supports Zod v4) |

---

## 9. Frontend — API Client & Real-Time

| Package | Version | License | Purpose |
|---|---|---|---|
| **hono** (client only) | **^4.12.26** | MIT | `hc()` RPC client for type-safe API calls |
| **socket.io-client** | **^4.8.3** | MIT | WebSocket client — must match server 4.8.x line |

---

## 10. Frontend — Specialized UI

| Package | Version | License | Purpose |
|---|---|---|---|
| **@dnd-kit/core** | **^6.3.0** | MIT | Drag-and-drop for Kanban board |
| **@dnd-kit/sortable** | **^10.0.0** | MIT | Sortable preset for DnD Kit |
| **@tiptap/react** | **^3.0.0** | MIT | Rich text editor (if using `@mantine/tiptap`) |
| **@tiptap/starter-kit** | **^3.0.0** | MIT | Tiptap default extensions |
| **@tiptap/extension-collaboration** | **^3.0.0** | MIT | Real-time collaborative editing |
| **recharts** | **^3.0.0** | MIT | Chart library (if using `@mantine/charts`) |

---

## 11. Monorepo & Build

| Package | Version | License | Purpose |
|---|---|---|---|
| **pnpm** | **^10.12.0** | MIT | Package manager (v10 = security-hardened, lifecycle scripts off by default) |
| **turborepo** | **^2.5.0** | MIT | Monorepo build orchestration (caching, parallelization) |

---

## 12. Testing

| Package | Version | License | Purpose |
|---|---|---|---|
| **vitest** | **^4.1.9** | MIT | Unit/integration test runner (Vite-native, Jest-compatible API) |
| **@vitest/coverage-v8** | **^4.1.9** | MIT | Code coverage with V8 engine |
| **@testing-library/react** | **^16.3.0** | MIT | React component testing utilities |
| **@testing-library/jest-dom** | **^6.6.0** | MIT | Custom DOM matchers (toBeInTheDocument, etc.) |
| **@testing-library/user-event** | **^14.6.0** | MIT | Simulate real user interactions |
| **msw** | **^2.8.0** | MIT | API mocking for frontend tests |
| **supertest** | **^7.1.0** | MIT | HTTP assertion for backend API integration tests |

---

## 13. Code Quality & Formatting

| Package | Version | License | Purpose |
|---|---|---|---|
| **eslint** | **^9.29.0** | MIT | Linter (flat config: `eslint.config.js`) |
| **typescript-eslint** | **^8.34.0** | MIT | TypeScript ESLint integration (replaces `@typescript-eslint/parser` + `plugin`) |
| **eslint-plugin-react** | **^7.37.0** | MIT | React-specific lint rules |
| **eslint-plugin-react-hooks** | **^5.2.0** | MIT | React Hooks lint rules |
| **eslint-config-prettier** | **^10.1.0** | MIT | Disables ESLint rules that conflict with Prettier |
| **prettier** | **^3.6.0** | MIT | Code formatter |
| **lint-staged** | **^16.1.0** | MIT | Run linters on staged files only |
| **husky** | **^9.1.0** | MIT | Git hooks (pre-commit → lint-staged) |

---

## 14. Container Images

| Image | Tag | Purpose |
|---|---|---|
| **node** | `node:22-alpine` | Build & runtime for API + Web |
| **postgres** | `postgres:18-alpine` | Database (aligned across dev, CI, prod) |
| **redis** | `redis:7-alpine` | Cache, Pub/Sub, BullMQ backend |
| **nginx** | `nginx:alpine` | Reverse proxy, SSL, static files |
| **dpage/pgadmin4** | `latest` | Database admin UI (dev profile only) |

---

## 15. Techniques & Patterns

### 15.1 Architecture Techniques

| Technique | Where Applied | Description |
|---|---|---|
| **Domain-Driven Design (DDD)** | Entire system | 9 bounded contexts, aggregates, context map |
| **CQRS-lite** | Service layer | Read models via Kysely queries, write models via service+repository |
| **Event-Driven Architecture** | Cross-context communication | Domain events → audit trail, notifications, workflow triggers |
| **Modular Monolith** | Backend | Single deployable, module-isolated code; decomposable later |
| **Feature-Module Architecture** | Frontend | `modules/{feature}/components|hooks|pages` aligned with DDD contexts |
| **Repository Pattern** | Data access | `BaseRepository` → per-module repositories with Kysely |
| **Optimistic Concurrency** | All aggregates | `version` column + `WHERE version = expectedVersion` |
| **Row-Level Security (RLS)** | PostgreSQL | `tenant_id` column + `current_setting('app.current_tenant_id')` |
| **Security-Barrier Views** | `users` table | `qms.tenant_users` view for cross-tenant user isolation |
| **Double-Submit Cookie CSRF** | Auth | `csrf-csrf` package: cookie + header must match |
| **httpOnly Cookie Auth** | Auth | Access + refresh tokens in httpOnly cookies, not localStorage |
| **HMAC-SHA256 Audit Signing** | Audit trail | Each audit record signed; chain verifiable |
| **Event Correlation** | Event bus | `correlationId` + `causationId` on every domain event |
| **Partition by Range** | `audit_log` table | Monthly PostgreSQL partitions via `GENERATED ALWAYS AS IDENTITY` |
| **Atomic Number Generation** | Document/CAPA numbers | `INSERT ... ON CONFLICT DO UPDATE` upsert pattern (race-free) |

### 15.2 Frontend Techniques

| Technique | Where Applied | Description |
|---|---|---|
| **Server State vs UI State** | React Query vs useState | Server data in React Query cache; UI-only state in components |
| **Query Key Factory** | React Query | Structured keys: `['documents', 'list', filters]`, `['documents', 'detail', id]` |
| **Optimistic Updates** | Mutations | Update cache before server response for instant UX |
| **Prefetching** | Route loaders | `queryClient.prefetchQuery()` on hover/focus |
| **Hono RPC Client** | API layer | End-to-end type safety from server route types to client |
| **Zod Schema Sharing** | `packages/shared-types` | Same Zod schemas for API validation + form validation |
| **Status Badge Mapping** | UI patterns | Centralized `STATUS_CONFIG` object for consistent color/label |
| **Filter Builder** | List pages | `FilterConfig` type for consistent filter UI across all list views |

### 15.3 DevOps Techniques

| Technique | Where Applied | Description |
|---|---|---|
| **Rootless Containers** | Podman | No root daemon — containers run as unprivileged user |
| **`--read-only` Containers** | Production | Container filesystem immutable; only volumes writable |
| **`--cap-drop ALL`** | Production | Drop all Linux capabilities, add back only `NET_BIND_SERVICE` |
| **Health Checks** | All services | `pg_isready`, `redis-cli ping`, `/health` endpoint |
| **Graceful Shutdown** | API server | `SIGTERM` handler completes in-flight requests |
| **Dependabot / Renovate** | CI | Automated dependency updates with priority on Hono + Socket.IO security |
| **Conventional Commits** | Git | `feat:`, `fix:`, `docs:`, `chore:`, `refactor:` |
| **Squash Merge** | PR workflow | Clean history on `main` and `develop` |

### 15.4 Security Techniques

| Technique | Where Applied | Description |
|---|---|---|
| **JWT in httpOnly Cookies** | Auth | Tokens never touch JavaScript; CSRF protection via double-submit |
| **CORS Strict Origin** | Backend | `FRONTEND_URL` validated as non-wildcard, non-localhost in production |
| **HMAC Audit Integrity** | Audit trail | Tamper-evident chain; `AuditVerifier.verifyChain()` for ISO compliance |
| **RLS Tenant Isolation** | Database | PostgreSQL enforces tenant data isolation at query level |
| **Transaction-Scoped `set_config`** | RLS middleware | `true` for `is_local` prevents cross-request tenant leakage |
| **Zod Input Validation** | All API inputs | Every request body/query param validated before processing |
| **Non-Root Container** | All containers | `USER nodejs` (UID 1001) in Containerfile |
| **Security Headers** | Nginx | HSTS, X-Frame-Options, X-Content-Type-Options, CSP |

---

## 16. Complete `package.json` (Root)

```json
{
  "name": "qms-platform",
  "version": "0.1.0",
  "private": true,
  "packageManager": "pnpm@10.12.1",
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "lint": "turbo lint",
    "test": "turbo test",
    "typecheck": "turbo typecheck",
    "migrate": "dbmate up",
    "migrate:down": "dbmate down",
    "migrate:new": "dbmate new",
    "migrate:status": "dbmate status",
    "seed": "tsx scripts/seed.ts"
  },
  "devDependencies": {
    "turbo": "^2.5.0",
    "prettier": "^3.6.0",
    "eslint": "^9.29.0",
    "typescript-eslint": "^8.34.0",
    "eslint-config-prettier": "^10.1.0",
    "husky": "^9.1.0",
    "lint-staged": "^16.1.0"
  },
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{json,css,md}": ["prettier --write"]
  }
}
```

## 17. `apps/api/package.json`

```json
{
  "name": "@qms/api",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src/"
  },
  "dependencies": {
    "hono": "^4.12.26",
    "@hono/node-server": "^2.0.5",
    "@hono/zod-validator": "^0.5.0",
    "kysely": "^0.29.2",
    "pg": "^8.20.0",
    "pg-query-stream": "^4.14.0",
    "zod": "^4.4.3",
    "socket.io": "^4.8.3",
    "bullmq": "^5.78.0",
    "ioredis": "^5.10.1",
    "tsyringe": "^4.8.0",
    "csrf-csrf": "^4.0.3",
    "bcryptjs": "^2.4.3",
    "uuid": "^11.1.0",
    "diff": "^7.0.0",
    "nodemailer": "^7.0.0"
  },
  "devDependencies": {
    "typescript": "~6.0.3",
    "tsx": "^4.19.0",
    "@types/pg": "^8.11.0",
    "@types/bcryptjs": "^2.4.6",
    "@types/uuid": "^11.0.0",
    "vitest": "^4.1.9",
    "@vitest/coverage-v8": "^4.1.9",
    "supertest": "^7.1.0",
    "@types/supertest": "^6.0.3",
    "eslint": "^9.29.0",
    "typescript-eslint": "^8.34.0"
  }
}
```

## 18. `apps/web/package.json`

```json
{
  "name": "@qms/web",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "lint": "eslint src/"
  },
  "dependencies": {
    "react": "^19.2.7",
    "react-dom": "^19.2.7",
    "react-router": "^7.18.0",
    "@mantine/core": "^9.3.2",
    "@mantine/hooks": "^9.3.2",
    "@mantine/notifications": "^9.3.2",
    "@mantine/form": "^9.3.2",
    "@mantine/dates": "^9.3.2",
    "@mantine/modals": "^9.3.2",
    "@mantine/dropzone": "^9.3.2",
    "@tanstack/react-query": "^5.101.0",
    "react-hook-form": "^7.57.0",
    "@hookform/resolvers": "^5.4.0",
    "hono": "^4.12.26",
    "socket.io-client": "^4.8.3",
    "@dnd-kit/core": "^6.3.0",
    "@dnd-kit/sortable": "^10.0.0",
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "typescript": "~6.0.3",
    "vite": "^8.0.16",
    "@vitejs/plugin-react": "^4.5.0",
    "@tanstack/react-query-devtools": "^5.101.0",
    "postcss": "^8.5.0",
    "postcss-preset-mantine": "^1.17.0",
    "postcss-simple-vars": "^7.0.1",
    "vitest": "^4.1.9",
    "@vitest/coverage-v8": "^4.1.9",
    "@testing-library/react": "^16.3.0",
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/user-event": "^14.6.0",
    "msw": "^2.8.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "eslint": "^9.29.0",
    "typescript-eslint": "^8.34.0",
    "eslint-plugin-react": "^7.37.0",
    "eslint-plugin-react-hooks": "^5.2.0",
    "eslint-config-prettier": "^10.1.0"
  }
}
```

## 19. `packages/shared-types/package.json`

```json
{
  "name": "@qms/shared-types",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": { "import": "./dist/index.js", "types": "./dist/index.d.ts" }
  },
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "typescript": "~6.0.3"
  }
}
```

---

## 20. Version Pinning Rationale (Security-Critical)

These three packages have active CVEs that directly affect this SAD:

| Package | Pin | CVE | Impact | Reference |
|---|---|---|---|---|
| **hono** | ≥4.12.26 | CORS credential reflection + JWT time-claim bypass | Any site can make credentialed cross-origin requests; non-numeric `exp` bypasses expiry | SAD §17.5 |
| **socket.io** | ≥4.8.3 | CVE-2026-33151 | Full advisory pending; flagged as "upgrade as soon as possible" severity | SAD §17.6 |
| **react** | ≥19.2.7 | N/A (hard peer dep) | Mantine v9 requires React 19.2+ — fails peer-dependency resolution below this | SAD §17.3 |

---

## 21. Re-verification Schedule

Per the dependency audit (SAD §17.10), re-run the version audit:

| Milestone | Date | Action |
|---|---|---|
| **MVP Start** | Before Phase 1 Sprint 1 | Verify all pins against latest npm registry |
| **Alpha Release** | Week 12 | Full audit + `pnpm audit` |
| **Beta Release** | Week 18 | Full audit + Socket.IO CVE confirmation |
| **MVP Release** | Week 24 | Full audit before production deployment |
| **Phase 7** | Month 7 | Revisit React Router v8 adoption decision |

```bash
# Quick version check script
pnpm outdated
pnpm audit
npx npm-check-updates -n   # dry-run, don't modify package.json
```
