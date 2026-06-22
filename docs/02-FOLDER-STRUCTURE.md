# 02 — Folder Structure

## Monorepo Layout (pnpm workspaces)

```
qms-platform/
├── apps/
│   ├── web/                          # React Frontend
│   │   ├── public/
│   │   │   └── index.html
│   │   ├── src/
│   │   │   ├── main.tsx
│   │   │   ├── App.tsx
│   │   │   ├── router.tsx
│   │   │   ├── query/                # React Query setup
│   │   │   │   ├── queryClient.ts
│   │   │   │   └── prefetchers/
│   │   │   ├── hooks/                # Shared React hooks
│   │   │   │   ├── useAuth.ts
│   │   │   │   ├── useTenant.ts
│   │   │   │   ├── usePermissions.ts
│   │   │   │   ├── useSocket.ts
│   │   │   │   └── useWorkflow.ts
│   │   │   ├── api/                  # API client layer (Hono RPC style)
│   │   │   │   ├── client.ts
│   │   │   │   ├── auth.ts
│   │   │   │   ├── documents.ts
│   │   │   │   ├── projects.ts
│   │   │   │   ├── tasks.ts
│   │   │   │   ├── capa.ts
│   │   │   │   ├── audits.ts
│   │   │   │   ├── training.ts
│   │   │   │   ├── knowledge.ts
│   │   │   │   └── workflows.ts
│   │   │   ├── modules/              # Feature modules (aligned with bounded contexts)
│   │   │   │   ├── auth/             # Login, register, password reset
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── iam/              # User, role, permission management
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── documents/        # Document control & versioning
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── projects/         # Project management
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── tasks/            # Task management
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── quality/          # CAPA, non-conformance, audits
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── training/         # Training & competency
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── knowledge/        # Wiki-style knowledge base
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   ├── workflows/        # Workflow designer & viewer
│   │   │   │   │   ├── components/
│   │   │   │   │   ├── pages/
│   │   │   │   │   └── hooks/
│   │   │   │   └── audit-trail/      # Audit log viewer
│   │   │   │       ├── components/
│   │   │   │       └── pages/
│   │   │   ├── components/           # Shared UI components
│   │   │   │   ├── common/           # Buttons, inputs, modals
│   │   │   │   ├── layout/           # Header, sidebar, main layout
│   │   │   │   ├── data/             # Data table, pagination, filters
│   │   │   │   └── workflow/         # Workflow state diagram, step cards
│   │   │   ├── styles/               # Mantine theme, global CSS
│   │   │   │   └── theme.ts
│   │   │   ├── utils/
│   │   │   └── types/                # Shared TypeScript types
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   └── tsconfig.json
│   │
│   └── api/                          # HonoJS Backend
│       ├── src/
│       │   ├── index.ts              # Hono app entry
│       │   ├── app.ts                # App configuration
│       │   ├── routes/               # Route handlers
│       │   │   ├── index.ts
│       │   │   ├── auth.routes.ts
│       │   │   ├── users.routes.ts
│       │   │   ├── tenants.routes.ts
│       │   │   ├── documents.routes.ts
│       │   │   ├── projects.routes.ts
│       │   │   ├── tasks.routes.ts
│       │   │   ├── capa.routes.ts
│       │   │   ├── audits.routes.ts
│       │   │   ├── training.routes.ts
│       │   │   ├── knowledge.routes.ts
│       │   │   ├── workflows.routes.ts
│       │   │   └── socket.routes.ts
│       │   ├── modules/              # Feature modules (aligned with bounded contexts)
│       │   │   ├── iam/
│       │   │   │   ├── iam.service.ts
│       │   │   │   ├── iam.repository.ts
│       │   │   │   └── iam.types.ts
│       │   │   ├── documents/
│       │   │   │   ├── documents.service.ts
│       │   │   │   ├── documents.repository.ts
│       │   │   │   └── documents.types.ts
│       │   │   ├── projects/
│       │   │   │   ├── projects.service.ts
│       │   │   │   ├── projects.repository.ts
│       │   │   │   └── projects.types.ts
│       │   │   ├── tasks/
│       │   │   │   ├── tasks.service.ts
│       │   │   │   ├── tasks.repository.ts
│       │   │   │   └── tasks.types.ts
│       │   │   ├── quality/
│       │   │   │   ├── quality.service.ts
│       │   │   │   ├── quality.repository.ts
│       │   │   │   └── quality.types.ts
│       │   │   ├── training/
│       │   │   │   ├── training.service.ts
│       │   │   │   ├── training.repository.ts
│       │   │   │   └── training.types.ts
│       │   │   ├── knowledge/
│       │   │   │   ├── knowledge.service.ts
│       │   │   │   ├── knowledge.repository.ts
│       │   │   │   └── knowledge.types.ts
│       │   │   ├── workflows/
│       │   │   │   ├── workflows.service.ts
│       │   │   │   ├── workflows.repository.ts
│       │   │   │   └── workflows.types.ts
│       │   │   └── audit/
│       │   │       ├── audit.service.ts
│       │   │       ├── audit.repository.ts
│       │   │       └── audit.types.ts
│       │   ├── domain/               # Shared domain models
│       │   │   ├── entities/
│       │   │   ├── value-objects/
│       │   │   ├── aggregates/
│       │   │   └── events/
│       │   ├── infrastructure/
│       │   │   ├── database/
│       │   │   │   ├── db.ts          # PostgreSQL connection
│       │   │   │   ├── migrations/    # SQL migration files
│       │   │   │   └── repositories/  # Base repository
│       │   │   ├── storage/
│       │   │   │   ├── local.ts       # Local file storage
│       │   │   │   └── storage.service.ts
│       │   │   ├── cache/
│       │   │   │   └── redis.ts       # Optional Redis cache
│       │   │   ├── socket/
│       │   │   │   └── socket.ts      # Socket.IO setup
│       │   │   └── auth/
│       │   │       ├── jwt.ts         # JWT handling
│       │   │       └── rbac.ts        # RBAC middleware
│       │   ├── shared/
│       │   │   ├── middleware/
│       │   │   │   ├── auth.middleware.ts
│       │   │   │   ├── tenant.middleware.ts
│       │   │   │   ├── rbac.middleware.ts
│       │   │   │   ├── validation.middleware.ts
│       │   │   │   ├── error.middleware.ts
│       │   │   │   └── audit.middleware.ts
│       │   │   ├── utils/
│       │   │   ├── constants/
│       │   │   └── types/
│       │   └── config/
│       │       └── index.ts          # Environment config
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   ├── shared-types/                 # Shared TypeScript types
│   │   ├── src/
│   │   │   ├── documents.ts
│   │   │   ├── projects.ts
│   │   │   ├── tasks.ts
│   │   │   ├── quality.ts
│   │   │   ├── training.ts
│   │   │   ├── knowledge.ts
│   │   │   ├── workflows.ts
│   │   │   ├── iam.ts
│   │   │   └── audit.ts
│   │   ├── package.json
│   │   └── tsconfig.json
│   │
│   └── eslint-config/                # Shared ESLint config
│       ├── package.json
│       └── index.js
│
├── database/
│   ├── migrations/                   # SQL migration files
│   │   ├── 001_create_tenants.sql
│   │   ├── 002_create_users.sql
│   │   ├── 003_create_roles_permissions.sql
│   │   ├── 004_create_documents.sql
│   │   ├── 005_create_projects.sql
│   │   ├── 006_create_tasks.sql
│   │   ├── 007_create_quality.sql
│   │   ├── 008_create_training.sql
│   │   ├── 009_create_knowledge.sql
│   │   ├── 010_create_workflows.sql
│   │   ├── 011_create_audit_log.sql
│   │   ├── 012_create_notifications.sql
│   │   ├── 013_create_rls_policies.sql
│   │   └── ...
│   └── seeds/                        # Seed data
│
├── scripts/
│   ├── migrate.ts                    # Migration runner
│   ├── seed.ts                       # Seed script
│   └── deploy.sh                     # Deployment script
│
├── docker/
│   ├── Dockerfile.web
│   ├── Dockerfile.api
│   ├── docker-compose.yml
│   └── docker-compose.prod.yml
│
├── docs/
│   ├── 00-SAD-INDEX.md
│   ├── 01-DDD-ARCHITECTURE.md
│   ├── 02-FOLDER-STRUCTURE.md
│   └── ... (all other SAD documents)
│
├── pnpm-workspace.yaml
├── turbo.json                        # Turborepo config
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Key Design Decisions

1. **Feature-Module Alignment**: Frontend modules mirror bounded contexts for clear ownership.
2. **Shared Types Package**: Single source of truth for TypeScript types used by both frontend and backend.
3. **Infrastructure Separation**: Database, storage, cache, and auth are abstracted behind interfaces.
4. **Migration-First**: Database changes are versioned SQL files, not ORM migrations.
5. **Docker-Ready**: Separate Dockerfiles for web and API enable independent scaling.

## Dependency Version Pins

See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) for full detail. At minimum, `apps/web/package.json` must pin:
```json
{
  "dependencies": {
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "@mantine/core": "^9.0.0",
    "react-router": "^7.18.0",
    "socket.io-client": "^4.8.3"
  }
}
```
React `^19.2.0` is a **hard requirement** of Mantine v9, not a suggestion — Mantine v9 will fail peer-dependency checks below this. React Router is intentionally pinned to the v7 line rather than the newly-released v8 (see audit §17.4).
