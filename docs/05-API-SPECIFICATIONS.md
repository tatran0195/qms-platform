# 05 — API Specifications

## 5.1 Architecture Style

- **RESTful** resource-oriented APIs
- **Hono RPC** type generation for frontend consumption
- **Versioned** at the URL path: `/api/v1/...`
- **JSON** request/response bodies
- **JWT Bearer** authentication
- **Tenant ID** passed via header: `X-Tenant-ID`

## 5.2 Response Envelope

```typescript
// Success
interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: {
    total?: number;
    page?: number;
    pageSize?: number;
    totalPages?: number;
  };
}

// Error
interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
```

## 5.3 Authentication & Authorization

```
POST   /api/v1/auth/login           → Authenticate user, return JWT
POST   /api/v1/auth/logout          → Invalidate JWT
POST   /api/v1/auth/refresh         → Refresh access token
POST   /api/v1/auth/forgot-password → Request password reset
POST   /api/v1/auth/reset-password  → Reset password with token
```

### JWT Payload
```json
{
  "sub": "user-uuid",
  "tenant": "tenant-slug",
  "roles": ["admin", "qa_manager"],
  "permissions": ["document:read", "document:write"],
  "exp": 1719000000,
  "iat": 1718900000
}
```

---

## 5.4 IAM API

```
GET    /api/v1/tenants                      → List tenants (super admin)
POST   /api/v1/tenants                      → Create tenant
GET    /api/v1/tenants/:id                  → Get tenant by ID
PATCH  /api/v1/tenants/:id                  → Update tenant
DELETE /api/v1/tenants/:id                  → Deactivate tenant

GET    /api/v1/users                        → List users (tenant-scoped)
POST   /api/v1/users                        → Create user
GET    /api/v1/users/:id                    → Get user by ID
PATCH  /api/v1/users/:id                    → Update user
DELETE /api/v1/users/:id                    → Deactivate user
GET    /api/v1/users/:id/roles              → Get user roles
POST   /api/v1/users/:id/roles              → Assign role

GET    /api/v1/roles                        → List roles
POST   /api/v1/roles                        → Create role
GET    /api/v1/roles/:id                    → Get role
PATCH  /api/v1/roles/:id                    → Update role
DELETE /api/v1/roles/:id                    → Delete role
GET    /api/v1/roles/:id/permissions         → Get role permissions
POST   /api/v1/roles/:id/permissions         → Assign permission

GET    /api/v1/permissions                  → List all permissions
```

---

## 5.5 Document Management API

```
GET    /api/v1/documents                    → List documents (paginated, filterable)
POST   /api/v1/documents                    → Create document
GET    /api/v1/documents/:id                → Get document
PATCH  /api/v1/documents/:id                → Update document
DELETE /api/v1/documents/:id                → Delete document
POST   /api/v1/documents/:id/submit         → Submit for review
POST   /api/v1/documents/:id/publish        → Publish document
POST   /api/v1/documents/:id/archive        → Archive document

GET    /api/v1/documents/:id/versions       → List versions
POST   /api/v1/documents/:id/versions       → Create new version
GET    /api/v1/documents/:id/versions/:vid  → Get specific version
GET    /api/v1/documents/:id/versions/:vid/content → Get version content
POST   /api/v1/documents/:id/versions/:vid/revert → Revert to version

GET    /api/v1/documents/:id/approvals      → List approval records
POST   /api/v1/documents/:id/approvals      → Create approval request
PATCH  /api/v1/documents/:id/approvals/:aid → Update approval (approve/reject)

GET    /api/v1/documents/:id/reviews        → List scheduled reviews
POST   /api/v1/documents/:id/reviews        → Schedule review
PATCH  /api/v1/documents/:id/reviews/:rid   → Update review

POST   /api/v1/documents/:id/attachments    → Upload attachment
GET    /api/v1/documents/:id/attachments    → List attachments
GET    /api/v1/documents/:id/attachments/:aid/download → Download attachment
DELETE /api/v1/documents/:id/attachments/:aid → Delete attachment

GET    /api/v1/document-categories          → List categories
POST   /api/v1/document-categories          → Create category
PATCH  /api/v1/document-categories/:id      → Update category
DELETE /api/v1/document-categories/:id     → Delete category
```

### Document Creation Request Body
```json
{
  "categoryId": "uuid",
  "title": "CAE Analysis Procedure",
  "description": "Standard procedure for CAE structural analysis",
  "tags": ["cae", "procedure", "structural"],
  "content": {
    "format": "markdown",
    "body": "# CAE Analysis Procedure\n\n..."
  },
  "reviewerId": "uuid",
  "approverId": "uuid",
  "reviewDueDate": "2025-03-01",
  "nextReviewDate": "2026-03-01"
}
```

---

## 5.6 Project Management API

```
GET    /api/v1/projects                     → List projects
POST   /api/v1/projects                     → Create project
GET    /api/v1/projects/:id                 → Get project
PATCH  /api/v1/projects/:id                 → Update project
DELETE /api/v1/projects/:id                 → Delete project
POST   /api/v1/projects/:id/start           → Start project
POST   /api/v1/projects/:id/complete        → Complete project

GET    /api/v1/projects/:id/members         → List members
POST   /api/v1/projects/:id/members         → Add member
DELETE /api/v1/projects/:id/members/:mid    → Remove member

GET    /api/v1/projects/:id/milestones      → List milestones
POST   /api/v1/projects/:id/milestones      → Create milestone
PATCH  /api/v1/projects/:id/milestones/:mid → Update milestone
DELETE /api/v1/projects/:id/milestones/:mid → Delete milestone

GET    /api/v1/projects/:id/deliverables    → List deliverables
POST   /api/v1/projects/:id/deliverables    → Create deliverable
PATCH  /api/v1/projects/:id/deliverables/:did → Update deliverable

GET    /api/v1/projects/:id/tasks           → List project tasks
GET    /api/v1/projects/:id/summary         → Project summary dashboard

GET    /api/v1/project-types                → List project types
POST   /api/v1/project-types                → Create project type
PATCH  /api/v1/project-types/:id            → Update project type
```

---

## 5.7 Task Management API

```
GET    /api/v1/tasks                        → List tasks
POST   /api/v1/tasks                        → Create task
GET    /api/v1/tasks/:id                    → Get task
PATCH  /api/v1/tasks/:id                    → Update task
DELETE /api/v1/tasks/:id                    → Delete task

POST   /api/v1/tasks/:id/assign             → Assign task
POST   /api/v1/tasks/:id/unassign           → Unassign task
POST   /api/v1/tasks/:id/start              → Start task
POST   /api/v1/tasks/:id/complete           → Complete task
POST   /api/v1/tasks/:id/block              → Block task

GET    /api/v1/tasks/:id/comments           → List comments
POST   /api/v1/tasks/:id/comments           → Add comment
PATCH  /api/v1/tasks/:id/comments/:cid      → Update comment
DELETE /api/v1/tasks/:id/comments/:cid      → Delete comment

GET    /api/v1/tasks/:id/time-entries       → List time entries
POST   /api/v1/tasks/:id/time-entries       → Log time
PATCH  /api/v1/tasks/:id/time-entries/:tid  → Update time entry
DELETE /api/v1/tasks/:id/time-entries/:tid  → Delete time entry

GET    /api/v1/tasks/my-tasks               → Current user's tasks
GET    /api/v1/tasks/dashboard              → Task dashboard (stats)
```

---

## 5.8 Quality Management API

### CAPA

```
GET    /api/v1/capas                        → List CAPAs
POST   /api/v1/capas                        → Create CAPA
GET    /api/v1/capas/:id                    → Get CAPA
PATCH  /api/v1/capas/:id                    → Update CAPA

POST   /api/v1/capas/:id/investigate        → Start investigation
POST   /api/v1/capas/:id/plan-actions       → Plan corrective actions
POST   /api/v1/capas/:id/implement          → Implement actions
POST   /api/v1/capas/:id/verify             → Verify effectiveness
POST   /api/v1/capas/:id/close              → Close CAPA

GET    /api/v1/capas/:id/actions            → List CAPA actions
POST   /api/v1/capas/:id/actions            → Create action
PATCH  /api/v1/capas/:id/actions/:aid       → Update action
POST   /api/v1/capas/:id/actions/:aid/complete → Mark action complete
POST   /api/v1/capas/:id/actions/:aid/verify   → Verify action

GET    /api/v1/capas/dashboard              → CAPA dashboard
```

### Non-Conformance

```
GET    /api/v1/non-conformances             → List NCRs
POST   /api/v1/non-conformances             → Create NCR
GET    /api/v1/non-conformances/:id         → Get NCR
PATCH  /api/v1/non-conformances/:id         → Update NCR
POST   /api/v1/non-conformances/:id/investigate → Start investigation
POST   /api/v1/non-conformances/:id/resolve → Resolve NCR
POST   /api/v1/non-conformances/:id/close   → Close NCR
POST   /api/v1/non-conformances/:id/escalate → Escalate
POST   /api/v1/non-conformances/:id/link-capa → Link to CAPA
```

---

## 5.9 Audit Management API

```
GET    /api/v1/audits                       → List audits
POST   /api/v1/audits                       → Create audit
GET    /api/v1/audits/:id                   → Get audit
PATCH  /api/v1/audits/:id                   → Update audit
POST   /api/v1/audits/:id/schedule          → Schedule audit
POST   /api/v1/audits/:id/start             → Start audit
POST   /api/v1/audits/:id/complete          → Complete audit
POST   /api/v1/audits/:id/close             → Close audit

GET    /api/v1/audits/:id/team              → List audit team
POST   /api/v1/audits/:id/team              → Add team member
DELETE /api/v1/audits/:id/team/:tid         → Remove team member

GET    /api/v1/audits/:id/checklists        → List checklists
POST   /api/v1/audits/:id/checklists        → Create checklist
PATCH  /api/v1/audits/:id/checklists/:cid   → Update checklist

GET    /api/v1/audits/:id/findings          → List findings
POST   /api/v1/audits/:id/findings          → Create finding
PATCH  /api/v1/audits/:id/findings/:fid     → Update finding
POST   /api/v1/audits/:id/findings/:fid/create-capa → Create CAPA from finding

GET    /api/v1/audits/:id/report            → Generate audit report
GET    /api/v1/audits/:id/report/download   → Download report PDF
```

---

## 5.10 Training & Competency API

```
GET    /api/v1/training/programs            → List training programs
POST   /api/v1/training/programs            → Create program
GET    /api/v1/training/programs/:id        → Get program
PATCH  /api/v1/training/programs/:id        → Update program
DELETE /api/v1/training/programs/:id        → Archive program

GET    /api/v1/training/programs/:id/modules → List modules
POST   /api/v1/training/programs/:id/modules → Create module
PATCH  /api/v1/training/programs/:id/modules/:mid → Update module

GET    /api/v1/training/records             → List training records
POST   /api/v1/training/records             → Create record
PATCH  /api/v1/training/records/:id         → Update record
POST   /api/v1/training/records/:id/complete → Complete training
POST   /api/v1/training/records/:id/assign  → Assign training

GET    /api/v1/training/competencies        → List competencies
POST   /api/v1/training/competencies        → Create competency
PATCH  /api/v1/training/competencies/:id    → Update competency

GET    /api/v1/training/competency-matrices → List matrices
POST   /api/v1/training/competency-matrices → Create matrix

GET    /api/v1/training/my-training         → Current user's training
GET    /api/v1/training/dashboard           → Training dashboard
GET    /api/v1/training/compliance-report   → Compliance report (export)
```

---

## 5.11 Knowledge Base API

```
GET    /api/v1/kb/categories                → List KB categories
POST   /api/v1/kb/categories                → Create category
PATCH  /api/v1/kb/categories/:id            → Update category
DELETE /api/v1/kb/categories/:id            → Delete category

GET    /api/v1/kb/articles                  → List articles (paginated)
POST   /api/v1/kb/articles                  → Create article
GET    /api/v1/kb/articles/:id              → Get article
PATCH  /api/v1/kb/articles/:id              → Update article
DELETE /api/v1/kb/articles/:id              → Delete article
POST   /api/v1/kb/articles/:id/publish      → Publish article
POST   /api/v1/kb/articles/:id/archive      → Archive article

GET    /api/v1/kb/articles/:id/versions     → List versions
POST   /api/v1/kb/articles/:id/versions     → Create version
GET    /api/v1/kb/articles/:id/versions/:vid → Get version

GET    /api/v1/kb/articles/:id/comments     → List comments
POST   /api/v1/kb/articles/:id/comments     → Add comment
PATCH  /api/v1/kb/articles/:id/comments/:cid → Update comment
DELETE /api/v1/kb/articles/:id/comments/:cid → Delete comment

GET    /api/v1/kb/search?q=...              → Full-text search articles
POST   /api/v1/kb/articles/:id/react        → Record reaction (helpful/not)
```

---

## 5.12 Workflow Engine API

```
GET    /api/v1/workflows/definitions        → List workflow definitions
POST   /api/v1/workflows/definitions        → Create definition
GET    /api/v1/workflows/definitions/:id    → Get definition
PATCH  /api/v1/workflows/definitions/:id    → Update definition
DELETE /api/v1/workflows/definitions/:id    → Delete definition

GET    /api/v1/workflows/instances          → List instances
GET    /api/v1/workflows/instances/:id      → Get instance
POST   /api/v1/workflows/instances/:id/transition → Perform transition
POST   /api/v1/workflows/instances/:id/cancel → Cancel workflow

GET    /api/v1/workflows/instances/:id/transitions → List transition history
GET    /api/v1/workflows/instances/:id/assignments → List active assignments
POST   /api/v1/workflows/instances/:id/assignments/:aid/respond → Respond to assignment

GET    /api/v1/workflows/:entityType/:entityId → Get workflow for entity
POST   /api/v1/workflows/:entityType/:entityId/start → Start workflow for entity
```

---

## 5.13 Audit Trail API

```
GET    /api/v1/audit-log                    → List audit events (paginated)
GET    /api/v1/audit-log/:id                → Get single event
GET    /api/v1/audit-log/entity/:entityType/:entityId → Events for entity
GET    /api/v1/audit-log/user/:userId       → Events by user
GET    /api/v1/audit-log/export             → Export audit log (CSV/PDF)
```

---

## 5.14 Notification API

```
GET    /api/v1/notifications                → List user notifications
GET    /api/v1/notifications/unread-count   → Count unread
POST   /api/v1/notifications/:id/read       → Mark as read
POST   /api/v1/notifications/read-all       → Mark all as read
DELETE /api/v1/notifications/:id            → Delete notification

GET    /api/v1/notifications/subscriptions  → Get notification preferences
PATCH  /api/v1/notifications/subscriptions  → Update preferences
```

---

## 5.15 WebSocket Events (Socket.IO)

```
// Client → Server
emit("join-tenant", { tenantId })
emit("join-room", { room: `entity:${entityType}:${entityId}` })
emit("document:update", { documentId, content })
emit("task:update", { taskId, changes })
emit("workflow:transition", { instanceId, action })
emit("typing", { entityId, entityType })

// Server → Client
on("notification:new", { notification })
on("document:updated", { documentId, version, updatedBy })
on("task:assigned", { taskId, assignedBy })
on("task:status-changed", { taskId, newStatus })
on("workflow:transitioned", { instanceId, newState })
on("audit:created", { auditId, status })
on("capa:updated", { capaId, newStatus })
on("user:online", { userId })
on("user:offline", { userId })
on("typing:indicator", { entityId, entityType, userId })
```

---

## 5.16 Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `AUTH_001` | 401 | Invalid or expired token |
| `AUTH_002` | 403 | Insufficient permissions |
| `AUTH_003` | 401 | Invalid credentials |
| `TENANT_001` | 404 | Tenant not found |
| `DOC_001` | 404 | Document not found |
| `DOC_002` | 409 | Document number conflict |
| `DOC_003` | 400 | Invalid document state for action |
| `WF_001` | 400 | Invalid workflow transition |
| `WF_002` | 403 | Not authorized for this workflow action |
| `VALIDATION_001` | 422 | Validation error (with field details) |
| `INTERNAL_001` | 500 | Internal server error |
