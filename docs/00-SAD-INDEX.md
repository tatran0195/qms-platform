# QMS Platform — Software Architecture Document (SAD) Index

## Company Profile
- **Business**: CAE Engineering Services & CAE Software Development
- **Legal Status**: Independent entity (formerly Vietnam branch of HQ)
- **Operations**: Supports HQ projects + independent customer projects
- **Compliance**: ISO 9001-ready, lightweight for daily engineering use

## Technology Stack
| Layer | Technology | Pinned Version (verified 2026-06-21) |
|-------|-----------|-----------|
| Frontend | React | 19.2.7 (Mantine v9 requires React 19.2+) |
| Frontend | Mantine | v9.3.x (latest 9.3.2) |
| Frontend | React Query | latest 5.x |
| Frontend | React Router | v7.18.x — **do not jump to v8 yet, see §Dependency Notes** |
| Backend | HonoJS | 4.12.26 — **must be ≥4.12.x, see §Dependency Notes for CVEs** |
| Backend | TypeScript | latest 5.x |
| Database | PostgreSQL | 18.x (latest 18.4) — see §Dependency Notes before adopting 18 |
| Storage | Local File System | — |
| Realtime | Socket.IO | latest patch on the 4.8.x line — **CVE-2026-33151, see §Dependency Notes** |

> ⚠️ **See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md)** for the full package-version audit (conducted 2026-06-21), including security advisories that affect this stack and version-specific implementation notes. The versions above reflect that audit; treat the version strings elsewhere in these documents (e.g. "React 19", "PostgreSQL 16+") as historical unless cross-checked against the audit.

## Document Structure

| # | Document | Description |
|---|----------|-------------|
| 1 | [01-DDD-ARCHITECTURE.md](./01-DDD-ARCHITECTURE.md) | Domain-Driven Design, Bounded Contexts, Aggregates |
| 2 | [02-FOLDER-STRUCTURE.md](./02-FOLDER-STRUCTURE.md) | Monorepo folder structure for frontend + backend |
| 3 | [03-POSTGRESQL-SCHEMA.md](./03-POSTGRESQL-SCHEMA.md) | Complete PostgreSQL schema with DDL |
| 4 | [04-ERD.md](./04-ERD.md) | Entity Relationship Diagram (Mermaid) |
| 5 | [05-API-SPECIFICATIONS.md](./05-API-SPECIFICATIONS.md) | RESTful API specifications |
| 6 | [06-BACKEND-ARCHITECTURE.md](./06-BACKEND-ARCHITECTURE.md) | HonoJS backend architecture |
| 7 | [07-FRONTEND-ARCHITECTURE.md](./07-FRONTEND-ARCHITECTURE.md) | React frontend architecture |
| 8 | [08-PERMISSION-MATRIX.md](./08-PERMISSION-MATRIX.md) | RBAC permission matrix |
| 9 | [09-WORKFLOW-ENGINE.md](./09-WORKFLOW-ENGINE.md) | Configurable workflow engine design |
| 10 | [10-EVENT-DRIVEN-ARCHITECTURE.md](./10-EVENT-DRIVEN-ARCHITECTURE.md) | Event-driven architecture with Socket.IO |
| 11 | [11-AUDIT-LOGGING.md](./11-AUDIT-LOGGING.md) | Full audit trail strategy |
| 12 | [12-DOCUMENT-VERSIONING.md](./12-DOCUMENT-VERSIONING.md) | Document versioning strategy |
| 13 | [13-DATABASE-MIGRATION.md](./13-DATABASE-MIGRATION.md) | Database migration strategy |
| 14 | [14-DEPLOYMENT-ARCHITECTURE.md](./14-DEPLOYMENT-ARCHITECTURE.md) | Deployment architecture |
| 15 | [15-MVP-SCOPE.md](./15-MVP-SCOPE.md) | MVP scope definition |
| 16 | [16-FUTURE-ROADMAP.md](./16-FUTURE-ROADMAP.md) | Future roadmap |
| 17 | [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) | Package version audit & security advisories (2026-06-21) |

## Cross-Cutting Concerns
- Multi-tenancy (Row-Level Security)
- ISO 9001 Compliance Mapping
- Audit Trail (immutable)
- Document Versioning
- Approval Workflows
- Realtime Collaboration
