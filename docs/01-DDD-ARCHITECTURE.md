# 01 — Domain-Driven Design (DDD) Architecture

## 1. Strategic Design Overview

### 1.1 Core Domain
**Quality Management** — The heart of the platform. Encompasses document control, approval workflows, CAPA, audits, and training management. This is the differentiating capability.

### 1.2 Supporting Domains
- **Project Management** — Project lifecycle, tasks, deliverables, resource allocation
- **Knowledge Management** — Wiki-style documentation, standards, best practices
- **Collaboration** — Realtime communication, notifications, comments

### 1.3 Generic Domains
- **Identity & Access Management** — Authentication, RBAC, multi-tenancy
- **Audit Logging** — Immutable event trail
- **Notification Engine** — Email, in-app, Socket.IO push

---

## 2. Bounded Contexts

### BC-1: Identity & Access (IAM Context)
**Purpose**: User management, authentication, authorization, multi-tenancy.

| Concept | Description |
|---------|-------------|
| Tenant | Isolated organizational unit with its own data |
| User | Person with credentials and profile |
| Role | Named set of permissions |
| Permission | Atomic action on a resource type |
| UserTenantMapping | Links user to tenant with role |

**Aggregates**:
- `Tenant` (root) → `UserTenantMapping`, `TenantSettings`
- `User` (root) → `Role`, `Permission`

**Anti-Corruption Layer**: OAuth2/OIDC adapter for external identity providers (HQ SSO).

---

### BC-2: Document Management (DOC Context)
**Purpose**: Controlled documents, versioning, approval workflows, document lifecycle.

| Concept | Description |
|---------|-------------|
| Document | Controlled document (SOP, WI, Form, Template) |
| DocumentVersion | Immutable snapshot of document content |
| DocumentCategory | Classification (Quality Manual, Procedure, Work Instruction, etc.) |
| ApprovalRecord | Who approved what and when |
| DocumentReview | Periodic review tracking |

**Aggregates**:
- `Document` (root) → `DocumentVersion[]`, `ApprovalRecord[]`, `DocumentReview[]`

**ISO 9001 Clauses**: 7.5 (Documented Information)

---

### BC-3: Project Management (PM Context)
**Purpose**: Projects, tasks, milestones, deliverables, resource allocation.

| Concept | Description |
|---------|-------------|
| Project | CAE engineering or software development project |
| ProjectType | Engineering Service / Software Development |
| Task | Work item within a project |
| Milestone | Key project checkpoint |
| Deliverable | Tangible output requiring QA |
| ProjectMember | Role-based project participation |

**Aggregates**:
- `Project` (root) → `Task[]`, `Milestone[]`, `Deliverable[]`, `ProjectMember[]`

---

### BC-4: Quality Management (QM Context)
**Purpose**: CAPA, non-conformance, audits, corrective actions.

| Concept | Description |
|---------|-------------|
| CAPA | Corrective and Preventive Action |
| NonConformance | Deviation from requirements |
| Audit | Internal/external quality audit |
| AuditFinding | Observation from an audit |
| CorrectiveAction | Action item from CAPA or audit |
| EffectivenessCheck | Verification that corrective action worked |

**Aggregates**:
- `CAPA` (root) → `NonConformance`, `CorrectiveAction[]`, `EffectivenessCheck`
- `Audit` (root) → `AuditFinding[]`, `AuditChecklist`

**ISO 9001 Clauses**: 8.7 (Nonconforming Outputs), 10.2 (Nonconformity and CAPA), 9.2 (Internal Audit)

---

### BC-5: Training & Competency (TC Context)
**Purpose**: Training programs, competency matrices, training records.

| Concept | Description |
|---------|-------------|
| TrainingProgram | Structured training curriculum |
| TrainingModule | Individual training unit |
| TrainingRecord | User completion of training |
| Competency | Skill/certification requirement |
| CompetencyMatrix | Role-to-competency mapping |
| Assessment | Evaluation of competency |

**Aggregates**:
- `TrainingProgram` (root) → `TrainingModule[]`, `Assessment[]`
- `CompetencyMatrix` (root) → `Competency[]`

**ISO 9001 Clauses**: 7.2 (Competence), 7.3 (Awareness)

---

### BC-6: Knowledge Base (KB Context)
**Purpose**: Wiki-style knowledge repository, standards, best practices.

| Concept | Description |
|---------|-------------|
| Article | Knowledge base article |
| ArticleVersion | Versioned content snapshot |
| Category | Hierarchical article organization |
| Tag | Folksonomy labeling |
| Comment | Discussion on article |
| Reaction | Like/helpful feedback |

**Aggregates**:
- `Article` (root) → `ArticleVersion[]`, `Comment[]`, `Tag[]`

---

### BC-7: Workflow Engine (WF Context)
**Purpose**: Configurable state machines for document approval, CAPA lifecycle, task workflow.

| Concept | Description |
|---------|-------------|
| WorkflowDefinition | Configurable state machine blueprint |
| WorkflowState | A state in the workflow |
| WorkflowTransition | State change rule with guards |
| WorkflowInstance | Running workflow for a specific entity |
| WorkflowAction | Action performed in a state |
| WorkflowAssignment | Who can perform the next action |

**Aggregates**:
- `WorkflowDefinition` (root) → `WorkflowState[]`, `WorkflowTransition[]`
- `WorkflowInstance` (root) → `WorkflowAction[]`, `WorkflowAssignment[]`

---

### BC-8: Audit Trail (AT Context)
**Purpose**: Immutable logging of all system changes.

| Concept | Description |
|---------|-------------|
| AuditEvent | Single logged event |
| AuditEntity | Type of entity affected |
| AuditAction | CRUD operation performed |
| AuditSnapshot | Before/after state |

**Aggregates**:
- `AuditEvent` (root) — append-only, never modified

---

### BC-9: Notification (NOTIF Context)
**Purpose**: Multi-channel notification delivery.

| Concept | Description |
|---------|-------------|
| Notification | Single notification message |
| NotificationTemplate | Reusable message template |
| NotificationChannel | Email / In-App / Socket.IO |
| Subscription | User preference for notification types |

---

## 3. Context Map

```
┌─────────────────────────────────────────────────────────────────────┐
│                         QMS PLATFORM                                │
│                                                                     │
│  ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐  │
│  │   IAM    │────▶│   DOC    │────▶│    QM    │────▶│    TC    │  │
│  │ Context  │     │ Context  │     │ Context  │     │ Context  │  │
│  └────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘  │
│       │                │                │                │         │
│       │           ┌────▼─────┐     ┌────▼─────┐          │         │
│       │           │    PM    │     │    KB    │          │         │
│       │           │ Context  │     │ Context  │          │         │
│       │           └────┬─────┘     └────┬─────┘          │         │
│       │                │                │                │         │
│       └────────────────┼────────────────┼────────────────┘         │
│                        │                │                          │
│                   ┌────▼────────────────▼────┐                     │
│                   │     Workflow Engine      │                     │
│                   │         Context          │                     │
│                   └────────────┬─────────────┘                     │
│                                │                                  │
│                   ┌────────────▼─────────────┐                     │
│                   │       Audit Trail        │                     │
│                   │         Context          │                     │
│                   └────────────┬─────────────┘                     │
│                                │                                  │
│                   ┌────────────▼─────────────┐                     │
│                   │      Notification        │                     │
│                   │         Context          │                     │
│                   └──────────────────────────┘                     │
└─────────────────────────────────────────────────────────────────────┘

Relationship Types:
  ───▶  : Customer-Supplier (upstream feeds downstream)
  ───   : Partnership (mutual dependency)
  (implicit): Anti-Corruption Layer at IAM for HQ SSO integration
```

## 4. Aggregate Design Rules

1. **Transaction Boundary**: Each aggregate is modified in a single transaction.
2. **Invariants**: Business rules are enforced within aggregate boundaries.
3. **Event Sourcing for Audit**: All state changes emit domain events captured in the Audit Trail context.
4. **References by ID**: Cross-aggregate references use IDs, not object references.
5. **Optimistic Concurrency**: All aggregates use `version` column for optimistic locking.

## 5. Multi-Tenancy Strategy

- **Row-Level Security (RLS)**: Every table includes `tenant_id`. PostgreSQL RLS policies enforce data isolation at the database level.
- **Tenant as Aggregate Root**: `Tenant` is the root of the IAM aggregate; all other aggregates reference `tenant_id` for scoping.
- **Shared Schema, Isolated Data**: Single PostgreSQL schema with tenant-scoped queries. RLS prevents cross-tenant data access.
