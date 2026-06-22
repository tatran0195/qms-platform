# QMS Platform — Software Architecture Document (SAD)

## Document Control

| Attribute | Value |
|-----------|-------|
| **Project** | QMS Platform |
| **Version** | 1.0 |
| **Status** | Draft — Ready for Review |
| **Date** | 2026-06-20 |
| **Author** | Senior Solution Architect |
| **Audience** | Development Team, Stakeholders |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Business Context](#2-business-context)
3. [System Architecture Overview](#3-system-architecture-overview)
4. [Domain-Driven Design](#4-domain-driven-design)
5. [Database Architecture](#5-database-architecture)
6. [API Architecture](#6-api-architecture)
7. [Backend Architecture](#7-backend-architecture)
8. [Frontend Architecture](#8-frontend-architecture)
9. [Security Architecture](#9-security-architecture)
10. [Permission Model](#10-permission-model)
11. [Workflow Engine](#11-workflow-engine)
12. [Event-Driven Architecture](#12-event-driven-architecture)
13. [Audit & Compliance](#13-audit--compliance)
14. [Deployment Architecture](#14-deployment-architecture)
15. [MVP Scope](#15-mvp-scope)
16. [Future Roadmap](#16-future-roadmap)
17. [Implementation Guide](#17-implementation-guide)

---

## 1. Executive Summary

This document defines the complete software architecture for a **Quality Management System (QMS) Platform** designed for a company providing **CAE Engineering Services** and **CAE Software Development**. The platform must support the transition from a Vietnam branch to an independent legal entity while continuing to support HQ projects and execute independent customer projects.

### Key Design Goals

- **ISO 9001:2015 Ready**: Cover all clauses with traceable evidence
- **Engineering-Friendly**: Lightweight enough for daily use by engineers
- **Multi-Tenant**: Support multiple organizations with data isolation
- **Extensible**: Configurable workflows, pluggable integrations
- **Audit-Compliant**: Immutable audit trail for all system activities

### Technology Choices

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Frontend Framework | React 19 | Industry standard, strong ecosystem, React 19 performance improvements |
| UI Library | Mantine v9 | Comprehensive component library, excellent DX, accessible |
| Server State | React Query | Automatic caching, background refetching, devtools |
| Routing | React Router v7 | Industry standard, supports file-based routing |
| Backend | HonoJS | Lightweight, fast, Edge-compatible, excellent TypeScript support |
| Database | PostgreSQL 16 | RLS support, JSONB, full-text search, mature |
| Realtime | Socket.IO | Reliable, fallback support, room-based broadcasting |
| Storage | Local File System | Simple, cost-effective for MVP; upgradable to S3 |

---

## 2. Business Context

### Company Evolution

```
┌─────────────────────────┐     ┌─────────────────────────┐
│   Past: Vietnam Branch  │────▶│   Present: Independent   │
│   - HQ-directed work    │     │   - HQ project support   │
│   - No independent ops  │     │   - Independent projects │
│   - Shared systems      │     │   - Own QMS needed       │
└─────────────────────────┘     └─────────────────────────┘
```

### Operational Model

| Project Type | Description | Workflow |
|-------------|-------------|----------|
| **HQ-Supported** | Projects assigned from headquarters | Follow HQ standards + local adaptations |
| **Independent Customer** | Direct customer engagements | Company-defined standards |
| **Internal Improvement** | Process improvement initiatives | CAPA-driven workflows |

### Industry-Specific Requirements

| Area | CAE Engineering | Software Development |
|------|----------------|---------------------|
| Deliverables | Simulation reports, analysis results | Source code, test results, documentation |
| Quality Gates | Model verification, validation | Code review, testing, QA sign-off |
| Standards | Industry standards (ASME, etc.) | Coding standards, security reviews |
| Review Process | Peer review, expert validation | Pull request review, sprint review |

---

## 3. System Architecture Overview

### High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                           CLIENT LAYER                                │
│                                                                       │
│  ┌─────────────────────┐  ┌─────────────────────┐                    │
│  │   React Web App     │  │   Mobile App (P2)   │                    │
│  │   (React 19 +       │  │   (React Native)    │                    │
│  │    Mantine v9)      │  │                     │                    │
│  └─────────┬───────────┘  └─────────┬───────────┘                    │
│            │                        │                                 │
│            └────────────┬───────────┘                                 │
│                         │                                             │
├─────────────────────────┼─────────────────────────────────────────────┤
│                    API GATEWAY LAYER                                   │
│                         │                                             │
│  ┌──────────────────────▼──────────────────────┐                     │
│  │              Nginx / Load Balancer          │                     │
│  │              - Static file serving          │                     │
│  │              - API reverse proxy            │                     │
│  │              - WebSocket proxy              │                     │
│  │              - SSL termination              │                     │
│  └──────────────────────┬──────────────────────┘                     │
│                         │                                             │
├─────────────────────────┼─────────────────────────────────────────────┤
│                   APPLICATION LAYER                                    │
│                         │                                             │
│  ┌──────────────────────▼──────────────────────┐                     │
│  │              HonoJS API Server              │                     │
│  │              - RESTful endpoints            │                     │
│  │              - WebSocket (Socket.IO)        │                     │
│  │              - Middleware stack             │                     │
│  │              - Module-based architecture    │                     │
│  └──────────────────────┬──────────────────────┘                     │
│                         │                                             │
├─────────────────────────┼─────────────────────────────────────────────┤
│                     DATA LAYER                                         │
│                         │                                             │
│  ┌──────────────────────▼──────────────────────┐                     │
│  │              PostgreSQL 16+                 │                     │
│  │              - Row-Level Security           │                     │
│  │              - JSONB for flexible data      │                     │
│  │              - Full-text search             │                     │
│  │              - Partitioning (audit_log)     │                     │
│  └──────────────────────┬──────────────────────┘                     │
│                         │                                             │
│  ┌──────────────────────▼──────────────────────┐                     │
│  │              Local File System              │                     │
│  │              - Document attachments         │                     │
│  │              - File uploads                 │                     │
│  │              - Generated reports            │                     │
│  └─────────────────────────────────────────────┘                     │
└──────────────────────────────────────────────────────────────────────┘
```

### Module Dependency Graph

```
                    ┌──────────┐
                    │   IAM    │
                    │ Context  │
                    └────┬─────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
    ┌────▼────┐    ┌─────▼─────┐   ┌────▼─────┐
    │  DOC    │    │    PM     │   │    KB    │
    │ Context │    │  Context  │   │ Context  │
    └────┬────┘    └─────┬─────┘   └────┬─────┘
         │               │               │
         └───────────────┼───────────────┘
                         │
                    ┌────▼────┐
                    │   QM    │
                    │ Context │
                    └────┬────┘
                         │
              ┌──────────┼──────────┐
              │          │          │
         ┌────▼───┐ ┌───▼────┐ ┌───▼────┐
         │  WF    │ │  AT    │ │ NOTIF  │
         │Engine  │ │ Trail  │ │ Context│
         └────────┘ └────────┘ └────────┘
```

---

## 4. Domain-Driven Design

### 4.1 Bounded Contexts Summary

| Context | Code | Purpose | Key Aggregates |
|---------|------|---------|----------------|
| Identity & Access | IAM | Authentication, authorization, multi-tenancy | Tenant, User, Role, Permission |
| Document Management | DOC | Controlled documents, versioning, approval | Document, DocumentVersion |
| Project Management | PM | Projects, tasks, milestones, deliverables | Project, Task, Milestone |
| Quality Management | QM | CAPA, NCR, corrective actions | CAPA, NonConformance |
| Training & Competency | TC | Training programs, competency tracking | TrainingProgram, Competency |
| Knowledge Base | KB | Wiki-style articles, search | Article, Category |
| Audit Management | AUD | Internal/external audits | Audit, AuditFinding |
| Workflow Engine | WF | Configurable state machines | WorkflowDefinition, WorkflowInstance |
| Audit Trail | AT | Immutable activity logging | AuditEvent |
| Notification | NOTIF | Multi-channel alerts | Notification, Subscription |

### 4.2 Aggregate Design Principles

1. **Consistency Boundary**: Each aggregate enforces its own invariants
2. **Optimistic Locking**: `version` column on all aggregates
3. **Event Emission**: All state changes emit domain events
4. **ID-Based References**: Cross-aggregate references use IDs only
5. **Tenant Scoping**: All aggregates include `tenant_id`

### 4.3 Context Relationships

| Relationship | Type | Direction | Description |
|-------------|------|-----------|-------------|
| IAM → All | Customer-Supplier | Unidirectional | All contexts depend on IAM for tenant and user context |
| WF → DOC/QM/PM/TC/AUD | Customer-Supplier | Unidirectional | Workflow engine orchestrates lifecycles |
| DOC → AT | Published Language | Unidirectional | Document events published to audit trail |
| QM → WF | Partnership | Bidirectional | CAPA workflows managed by engine |
| PM → QM | Customer-Supplier | Unidirectional | Projects can trigger CAPAs |
| KB → AT | Published Language | Unidirectional | KB events published to audit trail |

---

## 5. Database Architecture

### 5.1 Schema Overview

- **32 tables** across 10 bounded contexts
- **Row-Level Security** on all tenant-scoped tables
- **Optimistic concurrency** via `version` columns
- **Partitioned audit log** for performance at scale
- **JSONB columns** for flexible document content and workflow definitions

### 5.2 Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| Single schema with RLS | Simpler than multi-schema, RLS enforces isolation |
| UUID primary keys | Globally unique, safe for distributed systems |
| BIGSERIAL for audit_log | Sequential IDs enable chronological ordering |
| JSONB for workflow definitions | Flexible schema for complex workflow rules |
| INET for IP addresses | Native PostgreSQL type for IP storage |
| TEXT[] for tags | Simple, queryable, no junction table needed |

### 5.3 Indexing Strategy

| Table | Indexes | Purpose |
|-------|---------|---------|
| All tenant-scoped | `tenant_id` | RLS optimization |
| documents | `status`, `category_id`, `owner_id`, `document_number` | Common query patterns |
| tasks | `project_id`, `assignee_id`, `status`, `due_date` | Task board, assignment queries |
| capas | `status`, `type`, `project_id`, `owner_id` | CAPA dashboard |
| audit_log | `entity_type`, `entity_id`, `created_at DESC` | Audit trail queries |

### 5.4 Data Retention

| Data Type | Retention | Action |
|-----------|-----------|--------|
| Active documents | Indefinite | Archive when obsolete |
| Archived documents | 10 years | Move to cold storage |
| Audit log | 10 years | Partition by month, archive old partitions |
| Domain events | 5 years | Purge after replay to snapshots |
| User sessions | 90 days | Auto-expire |

---

## 6. API Architecture

### 6.1 Design Principles

- **RESTful** resource-oriented design
- **Versioned** at URL path: `/api/v1/...`
- **JSON** request/response bodies
- **JWT Bearer** authentication
- **Tenant ID** via header: `X-Tenant-ID`
- **Hono RPC** type generation for frontend
- **Zod** validation on all inputs

### 6.2 Endpoint Summary

| Module | Endpoints | Description |
|--------|-----------|-------------|
| Auth | 5 | Login, logout, refresh, password reset |
| IAM | 14 | Users, roles, permissions, tenants |
| Documents | 20 | CRUD, versions, approvals, attachments |
| Projects | 16 | CRUD, members, milestones, deliverables |
| Tasks | 15 | CRUD, comments, time entries, board |
| CAPA | 12 | CRUD, actions, verification, dashboard |
| NCR | 8 | CRUD, investigation, resolution, escalation |
| Audits | 16 | CRUD, team, checklists, findings, reports |
| Training | 14 | Programs, modules, records, competencies |
| Knowledge Base | 13 | Articles, categories, search, comments |
| Workflows | 12 | Definitions, instances, transitions |
| Audit Log | 5 | Query, export, verify integrity |
| Notifications | 6 | List, read, subscribe, preferences |
| **Total** | **~160** | |

### 6.3 Response Format

```typescript
// Success
{
  "success": true,
  "data": { ... },
  "meta": { "total": 100, "page": 1, "pageSize": 20, "totalPages": 5 }
}

// Error
{
  "success": false,
  "error": {
    "code": "AUTH_002",
    "message": "Insufficient permissions: documents:approve",
    "details": { "resource": "documents", "action": "approve" }
  }
}
```

---

## 7. Backend Architecture

### 7.1 Modular Monolith

```
apps/api/src/
├── modules/           # Feature modules (IAM, DOC, PM, QM, etc.)
│   ├── {module}.service.ts    # Business logic
│   ├── {module}.repository.ts # Data access
│   └── {module}.types.ts      # TypeScript types
├── shared/
│   ├── middleware/    # Auth, tenant, RBAC, validation, audit, error
│   └── utils/         # Shared utilities
├── infrastructure/
│   ├── database/      # PostgreSQL connection, migrations
│   ├── storage/       # Local file storage
│   ├── socket/        # Socket.IO setup
│   └── auth/          # JWT, RBAC
└── domain/
    ├── entities/      # Domain models
    ├── aggregates/    # Aggregate roots
    ├── value-objects/ # Immutable value objects
    └── events/        # Domain event definitions
```

### 7.2 Middleware Stack

```
Request → Error Handler → Auth → Tenant → RBAC → Validation → Audit → Route Handler → Response
```

| Middleware | Purpose | Order |
|-----------|---------|-------|
| Error Handler | Catch and format errors | 1 (last in, first out) |
| Auth | Validate JWT, attach user | 2 |
| Tenant | Set tenant context, RLS variable | 3 |
| RBAC | Check permissions | 4 |
| Validation | Zod schema validation | 5 |
| Audit | Capture request/response for audit | 6 |
| Route Handler | Business logic execution | 7 |

### 7.3 Service Layer Pattern

Each service:
1. Receives validated input from route handler
2. Executes business logic within a database transaction
3. Publishes domain events on success
4. Returns standardized response

---

## 8. Frontend Architecture

### 8.1 Feature Module Structure

```
src/modules/{feature}/
├── components/    # Feature-specific UI components
├── hooks/         # React Query hooks, custom hooks
├── pages/         # Route-level page components
├── validators/    # Zod schemas for form validation
└── index.ts       # Public barrel exports
```

### 8.2 State Management

| State Type | Technology | Scope |
|-----------|------------|-------|
| Server State | React Query | Global query cache |
| UI State | useState/useReducer | Component-local |
| Auth State | React Context | Global |
| Form State | React Hook Form + Zod | Form-local |
| Socket State | React Context | Global |

### 8.3 Key UI Components

| Component | Purpose | Source |
|-----------|---------|--------|
| DataTable | Paginated, sortable, filterable tables | Mantine + custom |
| StatusBadge | Colored status indicators | Mantine Badge |
| WorkflowStepper | Visual workflow progress | Mantine Stepper |
| VersionTimeline | Document version history | Mantine Timeline |
| FilterBar | Column and tag filters | Mantine + custom |
| KanbanBoard | Task board with drag-and-drop | @dnd-kit |
| MarkdownEditor | Rich text editing | MDEditor / TipTap |
| ApprovalDialog | Review and approve documents | Mantine Modal |

---

## 9. Security Architecture

### 9.1 Authentication

- **JWT Bearer tokens** with 24-hour expiry
- **Refresh tokens** stored in httpOnly cookies
- **Password hashing** with bcrypt (cost factor 12)
- **Session management** with device tracking

### 9.2 Authorization

- **RBAC** with 14 pre-built roles
- **Permission-based** access control (resource:action)
- **Row-Level Security** in PostgreSQL for data isolation
- **Scope-based** permissions (tenant, project, document)

### 9.3 Data Protection

- **Tenant isolation** via RLS policies
- **Audit trail** with HMAC signatures for integrity
- **Input validation** with Zod schemas
- **Output sanitization** for XSS prevention
- **CSRF protection** for state-changing requests
- **Rate limiting** (planned for Phase 8)

### 9.4 Infrastructure Security

- **HTTPS only** in production (SSL/TLS 1.2+)
- **Security headers** (HSTS, X-Frame-Options, CSP)
- **Non-root Docker containers**
- **Secret management** via environment variables
- **Dependency scanning** in CI/CD pipeline

---

## 10. Permission Model

### 10.1 Role Hierarchy

```
super_admin
  └── tenant_admin
        ├── qa_manager
        │     ├── qa_auditor
        │     ├── reviewer (doc-scoped)
        │     └── approver (doc-scoped)
        ├── project_manager
        │     └── team_lead
        │           ├── engineer
        │           └── developer
        ├── viewer (read-only)
        ├── customer (project-scoped)
        └── auditor_external (read-only audit)
```

### 10.2 Permission Types

| Type | Description | Example |
|------|-------------|---------|
| Global | Applies to all resources of a type | `documents:read` |
| Scoped | Applies to specific resource instances | Project-specific task access |
| Role-based | Tied to user's role | QA Manager can approve documents |
| Attribute-based | Based on resource attributes | Only owner can edit draft documents |

### 10.3 Permission Checking Flow

```
1. Extract user from JWT → Get user roles for current tenant
2. Check global permissions → If allowed, proceed
3. Check scoped permissions → If user has project/document access, proceed
4. Check role-based permissions → If user's role allows the action, proceed
5. Check attribute-based permissions → If user owns or is assigned to resource, proceed
6. If no permission matches → Return 403 Forbidden
```

---

## 11. Workflow Engine

### 11.1 Architecture

```
┌─────────────────────────────────────────────────────┐
│                 Workflow Engine                      │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │  Definition  │  │  Instance    │  │  Assign-  │  │
│  │  Manager     │  │  Manager     │  │  ment Mgr │  │
│  └──────┬───────┘  └──────┬───────┘  └─────┬─────┘  │
│         │                 │                 │        │
│  ┌──────▼─────────────────▼─────────────────▼─────┐  │
│  │              State Machine Core                │  │
│  │  - Guard evaluation                            │  │
│  │  - Transition execution                        │  │
│  │  - Action dispatching                          │  │
│  │  - Assignment management                       │  │
│  └────────────────────┬───────────────────────────┘  │
│                       │                               │
│  ┌────────────────────▼───────────────────────────┐  │
│  │              Timeout & Escalation              │  │
│  │  - Cron-based scheduler                        │  │
│  │  - SLA tracking                                │  │
│  │  - Auto-escalation                             │  │
│  └────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### 11.2 Pre-Built Workflow Templates

| Template | Entity | States |
|----------|--------|--------|
| Document Approval | Document | draft → in_review → pending_approval → approved → published → archived |
| CAPA Lifecycle | CAPA | open → investigating → action_planned → in_progress → pending_verification → effectiveness_check → closed |
| NCR Process | NCR | identified → under_investigation → action_required → action_in_progress → verification_pending → closed |
| Audit Process | Audit | planned → scheduled → in_progress → completed → closed |
| Task Flow | Task | todo → in_progress → in_review → done |

### 11.3 Guard Types

| Guard | Evaluation | Example |
|-------|-----------|---------|
| Permission | User has required permission | `documents:approve` |
| Role | User has required role | `qa_manager` |
| Expression | Condition on instance data | `severity === 'critical'` |
| Custom | Callable validation function | `isDocumentOwner(userId)` |

---

## 12. Event-Driven Architecture

### 12.1 Event Bus

```
Service ──► Event Publisher ──► EventBus ──► Handlers
                                      │
                                      ├─► Audit Logger (immutable trail)
                                      ├─► Notification Sender (alerts)
                                      ├─► Socket.IO Broadcaster (realtime)
                                      ├─► Workflow Trigger (state machine)
                                      └─► External Webhooks (integrations)
```

### 12.2 Event Categories

| Category | Example Events |
|----------|---------------|
| Document | created, version_created, submitted_for_review, approved, published, archived |
| Project | created, status_changed, member_added, milestone_reached |
| Task | created, assigned, status_changed, commented, completed |
| CAPA | created, status_changed, action_completed, verified, closed |
| NCR | created, investigated, resolved, escalated |
| Audit | created, scheduled, started, finding_created, completed |
| Training | assigned, started, completed, expired |
| Workflow | started, transitioned, completed, cancelled |

### 12.3 Socket.IO Rooms

| Room Pattern | Purpose | Example |
|-------------|---------|---------|
| `tenant:{id}` | All users in tenant | Broadcast to entire organization |
| `entity:{type}:{id}` | Users viewing specific entity | Real-time document editing |
| `project:{id}` | Project team members | Task updates, comments |
| `user:{id}` | Personal notifications | Direct messages, assignments |

---

## 13. Audit & Compliance

### 13.1 Audit Trail Properties

| Property | Implementation |
|----------|---------------|
| Immutability | Append-only table, no UPDATE/DELETE |
| Completeness | Every mutation logged via middleware |
| Integrity | HMAC signature on each record |
| Traceability | Correlation IDs link related events |
| Tamper Evidence | Cryptographic chain verification |
| Retention | 10 years for quality records |

### 13.2 ISO 9001:2015 Clause Coverage

| Clause | Title | Implementation |
|--------|-------|----------------|
| 4.3 | Scope | Project metadata, tenant settings |
| 4.4 | QMS Processes | Workflow engine |
| 5.1 | Leadership | Dashboard, reports |
| 5.3 | Roles | RBAC system |
| 6.1 | Risk | CAPA system |
| 7.2 | Competence | Training & competency module |
| 7.3 | Awareness | Knowledge base |
| 7.5 | Documented Info | Document management |
| 8.1 | Operational Planning | Project management |
| 8.5 | Production/Service | Task execution |
| 8.6 | Release | Document approval |
| 8.7 | Nonconforming Outputs | NCR management |
| 9.1 | Monitoring | Reports, dashboards |
| 9.2 | Internal Audit | Audit management |
| 10.2 | CAPA | CAPA + NCR system |

### 13.3 Audit Log Query Patterns

| Query | Use Case |
|-------|----------|
| By entity | "Show all changes to document X" |
| By user | "Show all actions by user Y" |
| By date range | "Show all changes in March 2025" |
| By action type | "Show all approvals" |
| By correlation | "Show complete trace of event chain" |

---

## 14. Deployment Architecture

### 14.1 Development

```
Docker Compose:
  ├── postgres:5432
  ├── api:3000 (HonoJS, hot reload)
  ├── web:5173 (Vite dev server)
  └── pgadmin:8080 (optional)
```

### 14.2 Production

```
Infrastructure:
  ├── Nginx (reverse proxy, SSL)
  │     ├── Static files (React build)
  │     ├── API proxy → HonoJS cluster
  │     └── WebSocket proxy → Socket.IO
  │
  ├── HonoJS API (2+ instances)
  │     ├── Auto-scaling based on load
  │     └── Health checks
  │
  ├── PostgreSQL Primary
  │     └── Streaming replication → Replica
  │
  ├── Redis (caching, optional)
  │
  └── Local File Storage (or S3)
        └── Document attachments, uploads
```

### 14.3 CI/CD Pipeline

```
GitHub Actions:
  Push → Lint → Test → Build → Deploy
                              │
                    ┌─────────┴─────────┐
                    │                   │
              develop → staging    main → production
```

---

## 15. MVP Scope

### 15.1 Phased Delivery

| Phase | Duration | Features | ISO Clauses |
|-------|----------|----------|-------------|
| 1. Foundation | 4 weeks | Auth, IAM, RBAC, Dashboard, Audit Trail | 5.3, 7.1.2 |
| 2. Documents | 4 weeks | CRUD, Versioning, Approval, Categories | 7.5 |
| 3. Projects/Tasks | 4 weeks | CRUD, Kanban, Assignment, Time Logging | 8.1, 8.5.1 |
| 4. Knowledge Base | 3 weeks | Articles, Search, Categories, Tags | 7.3 |
| 5. Quality | 5 weeks | CAPA, NCR, Actions, Dashboards | 8.7, 10.2 |
| 6. Realtime | 3 weeks | Notifications, Socket.IO, Online Status | 7.4 |
| **Total** | **23 weeks** | | |

### 15.2 MVP Acceptance Criteria

**Must Have (P0):**
- [ ] User authentication and authorization
- [ ] Document creation, versioning, and approval
- [ ] Project and task management
- [ ] CAPA and NCR lifecycle management
- [ ] Immutable audit trail
- [ ] RBAC with pre-built roles
- [ ] Tenant-scoped data isolation

**Should Have (P1):**
- [ ] Document search and filtering
- [ ] Kanban task board
- [ ] Knowledge base with search
- [ ] In-app notifications
- [ ] Real-time updates

**Could Have (P2):**
- [ ] Time logging
- [ ] Typing indicators
- [ ] User online status

---

## 16. Future Roadmap

### 16.1 Phase 7 (Months 7-8): Audit & Training

- Audit management module (internal/external/supplier)
- Training & competency module
- Visual workflow designer
- Audit checklists with ISO 9001 clause mapping
- Training records with expiry alerts

### 16.2 Phase 8 (Months 9-12): Advanced Features

- Custom dashboard builder
- Advanced reporting & analytics
- SSO/SAML integration
- LDAP/AD sync
- Webhook system
- Multi-language support
- API rate limiting

### 16.3 Phase 9 (Months 13-18): Platform Maturity

- React Native mobile app
- AI-powered features (summarization, smart search)
- Advanced security (2FA, encryption at rest)
- Horizontal scaling (read replicas, Redis cluster)
- OpenTelemetry integration
- Blue-green deployments

---

## 17. Implementation Guide

### 17.1 Getting Started

```bash
# 1. Clone and install
git clone <repo-url> qms-platform
cd qms-platform
pnpm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your settings

# 3. Start infrastructure
docker compose up -d postgres

# 4. Run migrations
pnpm migrate

# 5. Seed data
pnpm seed

# 6. Start development
pnpm dev
```

### 17.2 Development Workflow

1. **Create feature branch**: `git checkout -b feature/DOC-123-add-versioning`
2. **Implement changes**: Follow module structure in `apps/api/src/modules/` and `apps/web/src/modules/`
3. **Write tests**: Unit tests for services, integration tests for APIs
4. **Run checks**: `pnpm lint && pnpm test && pnpm typecheck`
5. **Create migration**: If schema changes, add SQL file in `database/migrations/`
6. **Open PR**: Include description, screenshots, and test results
7. **Review**: At least 2 approvals required
8. **Merge**: Squash merge to `develop` branch

### 17.3 Key Conventions

| Convention | Rule |
|-----------|------|
| Naming | `kebab-case` for files, `camelCase` for variables, `PascalCase` for types/classes |
| Imports | Absolute paths from `src/`, grouped by: external → internal → relative |
| Error handling | Use `AppError` class with code and status |
| Database | Always use transactions for multi-table operations |
| API responses | Standard envelope: `{ success, data, meta? }` or `{ success, error }` |
| Logging | Structured JSON logging with correlation IDs |
| Commits | Conventional commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:` |

### 17.4 File Locations Reference

| What | Where |
|------|-------|
| Database schema | `database/schema.sql` |
| Migrations | `database/migrations/NNN_*.sql` |
| Backend entry | `apps/api/src/index.ts` |
| Backend modules | `apps/api/src/modules/` |
| Backend middleware | `apps/api/src/shared/middleware/` |
| Frontend entry | `apps/web/src/main.tsx` |
| Frontend modules | `apps/web/src/modules/` |
| Frontend components | `apps/web/src/components/` |
| Shared types | `packages/shared-types/src/` |
| Architecture docs | `docs/` |
| Docker configs | `docker/` |

---

## Appendix A: Glossary

| Term | Definition |
|------|-----------|
| **CAE** | Computer-Aided Engineering |
| **CAPA** | Corrective and Preventive Action |
| **NCR** | Non-Conformance Report |
| **QMS** | Quality Management System |
| **RBAC** | Role-Based Access Control |
| **RLS** | Row-Level Security (PostgreSQL) |
| **SOP** | Standard Operating Procedure |
| **WI** | Work Instruction |
| **OFI** | Opportunity for Improvement |
| **DPMO** | Defects Per Million Opportunities |
| **DDD** | Domain-Driven Design |
| **MVP** | Minimum Viable Product |

## Appendix B: References

- ISO 9001:2015 Quality Management Systems — Requirements
- HonoJS Documentation: https://hono.dev/
- React 19 Documentation: https://react.dev/
- Mantine Documentation: https://mantine.dev/
- PostgreSQL RLS: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- React Query Documentation: https://tanstack.com/query/latest

---

*Document End — QMS Platform Software Architecture Document v1.0*
*Last Updated: 2026-06-20*
*Next Review: Upon MVP completion*
