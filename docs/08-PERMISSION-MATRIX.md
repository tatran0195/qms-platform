# 08 — RBAC Permission Matrix

## 8.1 Role Definitions

| Role | Description | Scope |
|------|-------------|-------|
| `super_admin` | System-level administrator (all tenants) | System-wide |
| `tenant_admin` | Tenant-level administrator | Tenant |
| `qa_manager` | Quality assurance manager | Tenant |
| `qa_auditor` | Quality auditor | Tenant |
| `project_manager` | Project lead | Project-scoped |
| `team_lead` | Team leader (engineering/software) | Project-scoped |
| `engineer` | CAE engineer | Project-scoped |
| `developer` | Software developer | Project-scoped |
| `reviewer` | Document reviewer | Document-scoped |
| `approver` | Document approver | Document-scoped |
| `document_owner` | Document author/owner | Document-scoped |
| `viewer` | Read-only access | Tenant |
| `auditor_external` | External auditor (limited access) | Tenant (read-only) |
| `customer` | Customer portal access | Project-scoped |

---

## 8.2 Resource-Action Permission Map

### Resources
| Resource Code | Description |
|--------------|-------------|
| `users` | User accounts |
| `roles` | Role definitions |
| `tenants` | Tenant configuration |
| `documents` | Controlled documents |
| `document_versions` | Document version history |
| `document_categories` | Document classification |
| `projects` | Project records |
| `tasks` | Task items |
| `milestones` | Project milestones |
| `capas` | CAPA records |
| `ncrs` | Non-conformance reports |
| `audits` | Audit records |
| `audit_findings` | Audit findings |
| `training_programs` | Training curriculum |
| `training_records` | Training completion records |
| `competencies` | Skill definitions |
| `competency_matrices` | Role-competency mappings |
| `kb_articles` | Knowledge base articles |
| `kb_categories` | KB category structure |
| `workflows` | Workflow definitions and instances |
| `audit_log` | Audit trail (read-only) |
| `reports` | System reports |
| `settings` | System configuration |

### Actions
| Action | Description |
|--------|-------------|
| `create` | Create new records |
| `read` | View records |
| `update` | Modify existing records |
| `delete` | Remove records |
| `approve` | Approve records (documents, CAPAs) |
| `reject` | Reject records |
| `assign` | Assign work to others |
| `export` | Export data (CSV, PDF) |
| `import` | Import data from files |
| `admin` | Administrative operations |

---

## 8.3 Role-Permission Matrix

### Legend
- ✅ = Full permission (create, read, update, delete, approve, assign, export)
- R = Read only
- RW = Read + Write (create, read, update)
- RWA = Read + Write + Approve
- W = Write only (create, update)
- X = No permission
- * = Context-dependent (scoped by project, document, or tenant)

```
┌─────────────────────────────┬───────┬──────────┬──────────┬──────────┬───────────┬──────────┬───────────┐
│ Permission                  │super  │tenant    │qa        │qa        │project    │team      │engineer   │
│                             │admin  │admin     │manager   │auditor   │manager    │lead      │/developer │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ users:create                │  ✅   │   ✅     │   R      │   X      │   R       │   X      │   X       │
│ users:read                  │  ✅   │   ✅     │   ✅     │   R      │   R*      │   R*     │   R       │
│ users:update                │  ✅   │   ✅     │   R      │   X      │   R       │   X      │   X       │
│ users:delete                │  ✅   │   R      │   X      │   X      │   X       │   X      │   X       │
│ users:export                │  ✅   │   ✅     │   ✅     │   X      │   ✅      │   R      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ roles:*                     │  ✅   │   ✅     │   X      │   X      │   X       │   X      │   X       │
│ tenants:*                   │  ✅   │   R      │   X      │   X      │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ documents:create            │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   R*      │
│ documents:read              │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R*      │
│ documents:update            │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   R*      │
│ documents:delete            │  R    │   R      │   ✅     │   X      │   X       │   X      │   X       │
│ documents:approve           │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   X       │
│ documents:reject            │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   X       │
│ documents:export            │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R*      │
│ documents:publish           │  R    │   R      │   ✅     │   X      │   X       │   X      │   X       │
│ documents:archive           │  R    │   R      │   ✅     │   X      │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ document_versions:read      │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R*      │
│ document_versions:revert    │  R    │   R      │   ✅     │   X      │   X       │   X      │   X       │
│ document_categories:*       │  ✅   │   ✅     │   R      │   X      │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ projects:create             │  ✅   │   ✅     │   R      │   R      │   ✅      │   R      │   X       │
│ projects:read               │  ✅   │   ✅     │   R      │   R      │   R*      │   R*     │   R*      │
│ projects:update             │  ✅   │   ✅     │   R      │   R      │   RW*     │   RW*    │   RW*     │
│ projects:delete             │  ✅   │   R      │   X      │   X      │   X       │   X      │   X       │
│ projects:export             │  ✅   │   ✅     │   R      │   R      │   ✅      │   R      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ tasks:create                │  R    │   R      │   R      │   R      │   ✅      │   ✅     │   ✅      │
│ tasks:read                  │  R    │   R      │   R      │   R      │   R*      │   R*     │   R*      │
│ tasks:update                │  R    │   R      │   R      │   R      │   RW*     │   RW*    │   RW*     │
│ tasks:delete                │  R    │   R      │   R      │   R      │   W       │   W      │   W       │
│ tasks:assign                │  R    │   R      │   R      │   R      │   ✅      │   ✅     │   R       │
│ tasks:export                │  R    │   R      │   R      │   R      │   R*      │   R*     │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ milestones:*                │  R    │   R      │   R      │   R      │   RWA     │   RW     │   R       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ capas:create                │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   W*      │
│ capas:read                  │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R*      │
│ capas:update                │  R    │   R      │   ✅     │   R      │   R*      │   R*     │   W*      │
│ capas:approve               │  R    │   R      │   ✅     │   R      │   X       │   X      │   X       │
│ capas:reject                │  R    │   R      │   ✅     │   R      │   X       │   X      │   X       │
│ capas:close                 │  R    │   R      │   ✅     │   R      │   X       │   X      │   X       │
│ capas:export                │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ ncrs:create                 │  R    │   R      │   ✅     │   ✅     │   R*      │   R*     │   W*      │
│ ncrs:read                   │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R*      │
│ ncrs:update                 │  R    │   R      │   ✅     │   ✅     │   R*      │   R*     │   W*      │
│ ncrs:escalate               │  R    │   R      │   ✅     │   R      │   X       │   R      │   X       │
│ ncrs:resolve                │  R    │   R      │   ✅     │   ✅     │   R*      │   R*     │   W*      │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ audits:create               │  R    │   R      │   ✅     │   R      │   X       │   X      │   X       │
│ audits:read                 │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R       │
│ audits:update               │  R    │   R      │   ✅     │   W      │   X       │   X      │   X       │
│ audits:close                │  R    │   R      │   ✅     │   X      │   X       │   X      │   X       │
│ audits:export               │  ✅   │   ✅     │   ✅     │   ✅     │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ audit_findings:create       │  R    │   R      │   ✅     │   ✅     │   X       │   X      │   X       │
│ audit_findings:read         │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R       │
│ audit_findings:update       │  R    │   R      │   ✅     │   W      │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ training_programs:*         │  ✅   │   ✅     │   RWA    │   R      │   R       │   R      │   R       │
│ training_records:*          │  ✅   │   ✅     │   RWA    │   R      │   R*      │   R*     │   RW      │
│ competencies:*              │  ✅   │   ✅     │   RWA    │   R      │   R       │   R      │   R       │
│ competency_matrices:*       │  ✅   │   ✅     │   RWA    │   R      │   R       │   R      │   R       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ kb_articles:create          │  ✅   │   ✅     │   ✅     │   R      │   ✅      │   ✅     │   ✅      │
│ kb_articles:read            │  ✅   │   ✅     │   ✅     │   ✅     │   ✅      │   ✅     │   ✅      │
│ kb_articles:update          │  ✅   │   ✅     │   ✅     │   R      │   W*      │   W*     │   W*      │
│ kb_articles:delete          │  ✅   │   ✅     │   ✅     │   X      │   X       │   X      │   X       │
│ kb_articles:publish         │  ✅   │   ✅     │   ✅     │   X      │   R*      │   R*     │   R*      │
│ kb_categories:*             │  ✅   │   ✅     │   RWA    │   R      │   R       │   R      │   R       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ workflows:*                 │  ✅   │   ✅     │   R      │   X      │   X       │   X      │   X       │
│ workflow_instances:read     │  ✅   │   ✅     │   ✅     │   R      │   R*      │   R*     │   R*      │
│ workflow_instances:transition│ ✅   │   ✅     │   ✅     │   R      │   R*      │   R*     │   R*      │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ audit_log:read              │  ✅   │   ✅     │   ✅     │   ✅     │   R*      │   R*     │   R       │
│ audit_log:export            │  ✅   │   ✅     │   ✅     │   ✅     │   X       │   X      │   X       │
├─────────────────────────────┼───────┼──────────┼──────────┼──────────┼───────────┼──────────┼───────────┤
│ reports:*                   │  ✅   │   ✅     │   ✅     │   ✅     │   ✅      │   R      │   R       │
│ settings:*                  │  ✅   │   ✅     │   R      │   X      │   R       │   X      │   X       │
└─────────────────────────────┴───────┴──────────┴──────────┴──────────┴───────────┴──────────┴───────────┘
```

### Extended Roles

```
┌─────────────────────────────┬──────────┬──────────────┬──────────┬──────────┐
│ Permission                  │reviewer  │approver      │viewer    │ext_auditor│
│                             │(doc)     │(doc)         │          │          │
├─────────────────────────────┼──────────┼──────────────┼──────────┼──────────┤
│ users:*                     │   X      │   X          │   X      │   R      │
│ documents:read              │   R*     │   R*         │   R      │   R      │
│ documents:approve           │   X      │   RWA*       │   X      │   X      │
│ documents:reject            │   X      │   ✅         │   X      │   X      │
│ documents:export            │   R      │   ✅         │   R      │   ✅     │
│ tasks:read                  │   R*     │   R*         │   R      │   R      │
│ projects:read               │   R      │   R          │   R      │   R      │
│ capas:read                  │   R      │   R          │   R      │   R      │
│ ncrs:read                   │   R      │   R          │   R      │   R      │
│ audits:read                 │   X      │   X          │   X      │   ✅     │
│ audits:export               │   X      │   X          │   X      │   ✅     │
│ kb_articles:read            │   ✅     │   ✅         │   ✅     │   ✅     │
│ audit_log:read              │   X      │   X          │   R      │   ✅     │
└─────────────────────────────┴──────────┴──────────────┴──────────┴──────────┘

┌─────────────────────────────┬──────────────┬──────────────┐
│ Permission                  │  customer    │   qa_manager │
│                             │(project)     │   (full)     │
├─────────────────────────────┼──────────────┼──────────────┤
│ projects:read               │   R*         │   ✅         │
│ projects:export             │   R          │   ✅         │
│ tasks:read                  │   R*         │   ✅         │
│ documents:read              │   R*         │   ✅         │
│ capas:read                  │   X          │   ✅         │
│ ncrs:read                   │   X          │   ✅         │
│ audits:read                 │   X          │   ✅         │
│ training:read               │   X          │   ✅         │
│ reports:*                   │   R          │   ✅         │
└─────────────────────────────┴──────────────┴──────────────┘
```

---

## 8.4 Permission Inheritance Model

```
tenant_admin
    └── qa_manager
        ├── qa_auditor
        ├── reviewer (document-scoped)
        └── approver (document-scoped)
    └── project_manager
        └── team_lead
            ├── engineer
            └── developer
    └── viewer
    └── customer (project-scoped)
    └── auditor_external (tenant-scoped, read-only)
```

### Inheritance Rules
1. **Role hierarchy**: Higher roles inherit all permissions of lower roles within the same branch.
2. **Scoped permissions**: `project_manager`, `team_lead`, `engineer`, `developer` permissions are scoped to their assigned projects.
3. **Document-scoped roles**: `reviewer` and `approver` permissions apply only to documents they are assigned to review/approve.
4. **Customer role**: Limited to project-specific deliverables and status reports.
5. **External auditor**: Read-only access to audit-related data across the tenant.

---

## 8.5 Permission Checking Strategy

```typescript
// shared/middleware/rbac.middleware.ts
import { Context, Next } from 'hono';

export const rbacMiddleware = (required: { resource: string; action?: string }) => {
  return async (ctx: Context, next: Next) => {
    const user = ctx.get('user');
    const tenant = ctx.get('tenant');
    
    // Get user's roles for this tenant
    const roles = await getRolesForUser(user.id, tenant.id);
    
    // Check if any role has the required permission
    const hasPermission = await checkPermission(roles, required.resource, required.action);
    
    if (!hasPermission) {
      return ctx.json({
        success: false,
        error: {
          code: 'AUTH_002',
          message: `Insufficient permissions: ${required.resource}:${required.action}`
        }
      }, 403);
    }
    
    return next();
  };
};

// Permission check algorithm:
// 1. Check if user has a role with the exact permission
// 2. Check role inheritance chain
// 3. Check scope-based permissions (project, document)
// 4. Return true/false
```

---

## 8.6 ISO 9001 Permission Mapping

| ISO 9001 Clause | QMS Feature | Required Roles |
|-----------------|-------------|----------------|
| 4.3 Scope | Project visibility | All roles (scoped) |
| 4.4 QMS Processes | Workflow engine | qa_manager, tenant_admin |
| 5.1 Leadership | Reports, dashboards | qa_manager, tenant_admin, project_manager |
| 5.3 Org roles/responsibilities | RBAC system | tenant_admin, super_admin |
| 6.1 Risk & opportunities | CAPA system | qa_manager, qa_auditor |
| 7.1 Resources | Training, competency | qa_manager, project_manager |
| 7.2 Competence | Training & competency | qa_manager, all users (self) |
| 7.3 Awareness | KB, notifications | All users |
| 7.5 Documented information | Document management | All roles (scoped) |
| 8.1 Operational planning | Project management | project_manager, team_lead |
| 8.2 Customer requirements | Projects (customer) | project_manager, customer |
| 8.3 Design & development | Tasks, deliverables | engineer, developer, team_lead |
| 8.4 External providers | Audits (supplier) | qa_auditor, qa_manager |
| 8.5 Production/service provision | Task execution | engineer, developer |
| 8.6 Release of products | Document approval | approver, qa_manager |
| 8.7 Nonconforming outputs | NCR management | qa_auditor, qa_manager |
| 9.1 Monitoring/measurement | Reports, dashboards | qa_manager, tenant_admin |
| 9.2 Internal audit | Audit management | qa_auditor, qa_manager |
| 9.3 Management review | Reports | qa_manager, tenant_admin |
| 10.1 Improvement | CAPA system | qa_manager, all roles (submit) |
| 10.2 Nonconformity & CAPA | CAPA + NCR | qa_manager, qa_auditor |
