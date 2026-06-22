# 17 — Dependency Audit & Version Pinning

## 17.1 Overview

This document records a point-in-time audit (performed **2026-06-21**) of the latest available versions for every major package named in the SAD, cross-referenced against this platform's design decisions. It exists because the original documents (00, 01–16) reference packages by major version only (e.g. "React 19", "PostgreSQL 16+"), which is appropriate for architecture intent but insufficient for implementation — minor/patch versions matter here, in two cases for security reasons.

**How to use this document**: before scaffolding the project, pin `package.json` and `docker-compose.yml` versions to the values in §17.2. Re-run this audit before each major release (MVP, Phase 7, Phase 8...) since several packages here are on active release cadences.

---

## 17.2 Verified Current Versions (as of 2026-06-21)

| Package | SAD Reference | Latest Verified | Action Required |
|---------|---------------|------------------|------------------|
| `react` / `react-dom` | React 19 | **19.2.7** | Pin to `^19.2.0` minimum — required by Mantine v9 (see §17.3) |
| `@mantine/*` | Mantine v9 | **9.3.2** | Pin to `^9.0.0`; requires React ≥19.2 |
| `react-router` | React Router v7 | **v7.18.0** (v8.0.1 also released) | Stay on v7 line for MVP — see §17.4, do not adopt v8 yet |
| `@tanstack/react-query` | React Query | 5.x (no SAD-impacting changes found) | Pin to latest 5.x |
| `hono` | HonoJS | **4.12.26** | **Must pin ≥4.12.x** — multiple CVE fixes, see §17.5 |
| `@hono/node-server` | (implied) | 2.0.5 | Pin to `^2.0.0` |
| `socket.io` / `socket.io-client` | Socket.IO | 4.8.3 (patch with CVE-2026-33151 fix) | **Must use the patched 4.8.x build** — see §17.6 |
| `pg` (node-postgres) | PostgreSQL 16+ | n/a (client lib) | No SAD-impacting changes found |
| PostgreSQL server | PostgreSQL 16+ | **18.4** (19 in beta) | Recommend 18.x for new builds — see §17.7 |
| `zod` | Zod (implied by `@hono/zod-validator`) | 4.4.3 (v4 line) | No breaking changes affecting SAD code samples |
| `node-pg-migrate` | (migration tool) | not separately audited | No SAD-impacting changes found |

---

## 17.3 React 19 / Mantine v9 — Minimum Version Coupling

Mantine v9.0 (released 2026-03-31) introduced a hard dependency: **Mantine v9 requires React 19.2+ for all `@mantine/*` packages**. The SAD specifies "React 19" and "Mantine v9" without a minor version, which under-specifies a real constraint — installing Mantine v9 against React 19.0 or 19.1 will fail peer-dependency resolution.

**Action**: `02-FOLDER-STRUCTURE.md` and `07-FRONTEND-ARCHITECTURE.md` package.json examples should pin:
```json
"react": "^19.2.0",
"react-dom": "^19.2.0",
"@mantine/core": "^9.0.0"
```

No other Mantine v9 changes (Tiptap 3+ for `@mantine/tiptap`, Recharts 3+ for `@mantine/charts`) affect this SAD, since neither package is referenced in the documents.

---

## 17.4 React Router v8 — Do Not Adopt Yet

React Router v8 was released **2026-06-18** (three days before this audit), marking React Router v6 and Remix v2 as end-of-life. This is new information not available when the SAD was originally written.

**Recommendation: stay on React Router v7 for this project.**

Reasons:
- v7 continues to receive security updates; there is no urgency to move.
- v8's modern baseline requires **Node 22+, Vite 7+, React 19+, ESM-only** — the SAD's Docker images (`14-DEPLOYMENT-ARCHITECTURE.md`) are not yet pinned to a specific Node major version, so adopting v8 now would silently force a Node 22 floor across all containers.
- v8 removes `react-router-dom` as a package (use `react-router` and `react-router/dom` instead) — none of the SAD's code samples in `07-FRONTEND-ARCHITECTURE.md` import `react-router-dom` directly, so this is a latent rather than active conflict, but should be checked again before any v8 migration.

**Action**: pin `"react-router": "^7.18.0"` in `package.json`. Revisit this decision at the start of Phase 7 (per `16-FUTURE-ROADMAP.md`), by which point v8 will have more real-world mileage.

---

## 17.5 HonoJS — Security-Relevant Minimum Version

This is the most consequential finding in this audit. Recent Hono releases (rolled up to current `4.12.26`) include fixes for vulnerabilities that are **directly applicable to this SAD's design**:

1. **CORS credential reflection (`hono/cors`)**: a wildcard origin combined with `credentials: true` and no explicit origin would reflect the request's `Origin` header and still set `Access-Control-Allow-Credentials: true`. Any site a logged-in user visited could then make credentialed cross-origin requests and read responses from cookie-authenticated endpoints.
   - **Relevance to this SAD**: `06-BACKEND-ARCHITECTURE.md` §6.9 and `14-DEPLOYMENT-ARCHITECTURE.md`'s Socket.IO CORS config both set `origin: process.env.FRONTEND_URL` (not a wildcard) which is the safe pattern — but this should be treated as a **hard requirement**, not an implementation detail, given this CVE. Add an explicit check that `FRONTEND_URL` is never unset/wildcarded in production config validation (`06-BACKEND-ARCHITECTURE.md` §6.6 `envSchema`).

2. **JWT helper time-claim validation (`hono/utils/jwt`)**: improper validation of `exp`, `nbf`, and `iat` claims — falsy, non-finite, or non-numeric values could silently bypass time-based checks instead of being rejected per RFC 7519.
   - **Relevance to this SAD**: `05-API-SPECIFICATIONS.md` §5.3 documents the JWT payload shape (`exp`, `iat`) and `06-BACKEND-ARCHITECTURE.md`'s `authMiddleware` validates JWTs on every request. If Hono's own JWT helper is used for this (as implied, since Hono is the chosen framework), this vulnerability would mean a maliciously-crafted token with a non-numeric `exp` could bypass expiry checking entirely.
   - **Action**: pin `hono` to `^4.12.0` or later in `package.json`, and add an explicit unit test asserting that a token with `exp: "not-a-number"` or `exp: null` is rejected.

3. **`serveStatic` path traversal on Windows** and **AWS Lambda header-handling bugs** — lower relevance since this SAD's deployment target (`14-DEPLOYMENT-ARCHITECTURE.md`) is Docker/Linux, not Lambda or Windows-hosted Node, but worth knowing if deployment targets ever change.

**Action**: Update `14-DEPLOYMENT-ARCHITECTURE.md` Dockerfiles to pin `hono@^4.12.0` explicitly rather than a floating range, and add a dependency-update CI check (Dependabot/Renovate) specifically watching Hono security advisories given how load-bearing it is (auth, CORS, all API routing).

---

## 17.6 Socket.IO — CVE-2026-33151

A Socket.IO server release includes a fix for **CVE-2026-33151**. Full advisory text was not available in this audit's search results, but the GitHub release notes explicitly flag it as a "please upgrade as soon as possible" severity.

**Relevance to this SAD**: Socket.IO is used extensively — `10-EVENT-DRIVEN-ARCHITECTURE.md`'s entire real-time broadcast layer, `06-BACKEND-ARCHITECTURE.md` §6.9's auth-gated connection handler, and `05-API-SPECIFICATIONS.md` §5.15's WebSocket event catalog all depend on it.

**Action**:
- Pin `socket.io` and `socket.io-client` to the latest patch on the 4.8.x line (currently 4.8.3) in both `apps/api` and `apps/web` `package.json` files.
- Before going to production, manually confirm the patched version number against `https://github.com/socketio/socket.io/security/advisories` since the exact patched version was not fully resolved in this search pass — treat 4.8.3 as a floor, not a confirmed fix version, until verified.

---

## 17.7 PostgreSQL 18 — Recommended, With One Required Follow-up

PostgreSQL 18 is now the current major release (latest minor: 18.4), with PostgreSQL 19 in beta as of this audit. The SAD specifies "PostgreSQL 16+", which remains valid, but PostgreSQL 18 offers two improvements directly relevant to this schema:

- **Parallel GIN index builds** — relevant because `03-POSTGRESQL-SCHEMA.md` defines multiple JSONB columns (`documents.tags` via GIN-friendly array, `workflow_definitions.definition`, `audit_log.metadata`, etc.) that would benefit from faster index builds at scale.
- **Async I/O improvements** — generally beneficial for the audit-log and document-version-heavy write patterns in this system.

**Required follow-up if PostgreSQL 18 is adopted**: a recent out-of-cycle fix (`18.0`–`18.2` era) changed the volatility of `json_strip_nulls()` / `jsonb_strip_nulls()`. Any deployment that was on PostgreSQL 18.0, 18.1, or 18.2 must run a one-time superuser SQL fix (`UPDATE pg_catalog.pg_proc SET provolatile = 'i' WHERE oid IN ('3261','3262')`) against every database, including `template0`/`template1`. This SAD doesn't currently use `jsonb_strip_nulls()` in any documented function, but if it's introduced later (e.g., in a future audit-log cleanup utility), this fix must be applied first.

**Action**: Update `14-DEPLOYMENT-ARCHITECTURE.md`'s `docker-compose.yml` and `docker-compose.prod.yml` to use `postgres:18-alpine` instead of `postgres:16-alpine`, provided the team validates extension compatibility (the SAD uses `uuid-ossp` and `pgcrypto`, both stable across 16→18) in a staging environment first, per `13-DATABASE-MIGRATION.md` §13.11's own migration best practices ("test migrations in staging").

---

## 17.8 Items Audited With No SAD Impact

For completeness, the following were checked and found to have no changes requiring updates to this SAD:

- **React Query / TanStack Query** — no breaking changes affecting the `queryClient.ts` configuration in `07-FRONTEND-ARCHITECTURE.md` §7.3.
- **Zod** — current major (4.x) is compatible with all `z.object(...)`/`zValidator` usage shown in `06-BACKEND-ARCHITECTURE.md` §6.8.
- **`pg` (node-postgres)** — no version-specific concerns for the connection-pool and transaction patterns in `06-BACKEND-ARCHITECTURE.md` §6.5.

---

## 17.9 Summary of Required Actions

| # | Action | Document(s) Affected | Priority |
|---|--------|----------------------|----------|
| 1 | Pin `react`/`react-dom` to `^19.2.0` (Mantine v9 hard requirement) | `02-FOLDER-STRUCTURE.md`, `07-FRONTEND-ARCHITECTURE.md` | P0 |
| 2 | Pin `hono` to `^4.12.0`; add unit test for malformed JWT `exp` claim rejection | `06-BACKEND-ARCHITECTURE.md`, `14-DEPLOYMENT-ARCHITECTURE.md` | **P0 — security** |
| 3 | Confirm and pin patched `socket.io`/`socket.io-client` version against CVE-2026-33151 | `06-BACKEND-ARCHITECTURE.md`, `07-FRONTEND-ARCHITECTURE.md`, `14-DEPLOYMENT-ARCHITECTURE.md` | **P0 — security** |
| 4 | Stay on React Router v7 (`^7.18.0`); revisit v8 at Phase 7 | `02-FOLDER-STRUCTURE.md`, `07-FRONTEND-ARCHITECTURE.md` | P2 |
| 5 | Consider PostgreSQL 18 over 16 for new builds; validate extensions in staging first | `14-DEPLOYMENT-ARCHITECTURE.md`, `13-DATABASE-MIGRATION.md` | P1 |
| 6 | Add CI dependency-update monitoring (Dependabot/Renovate) specifically for Hono and Socket.IO security advisories | `14-DEPLOYMENT-ARCHITECTURE.md` §14.8 (CI/CD Pipeline) | P1 |

---

## 17.10 Audit Limitations

This audit was performed via web search on 2026-06-21 and reflects publicly available package registry and changelog information as of that date. It does **not** constitute a full security audit or penetration test. In particular:

- The exact patched version number for Socket.IO CVE-2026-33151 should be re-verified directly against the official GitHub security advisory before production deployment.
- This audit covers only packages explicitly named in the SAD; transitive dependencies were not individually audited.
- Re-run this audit before each major release milestone (`15-MVP-SCOPE.md` §15.4, `16-FUTURE-ROADMAP.md` §16.5) since several of these packages (Hono, Mantine, React Router) are on fast release cadences.
