# 03 — PostgreSQL Schema Design

## 3.0 Schema Configuration

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Default schema
SET search_path TO qms;
CREATE SCHEMA IF NOT EXISTS qms;
```

---

## 3.1 IAM Context

### Tenants

```sql
CREATE TABLE qms.tenants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(255) NOT NULL,
    slug            VARCHAR(100) NOT NULL UNIQUE,
    code            VARCHAR(50) NOT NULL UNIQUE,
    status          VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
    settings        JSONB NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by      UUID,
    updated_by      UUID
);

CREATE INDEX idx_tenants_slug ON qms.tenants(slug);
CREATE INDEX idx_tenants_code ON qms.tenants(code);

COMMENT ON TABLE qms.tenants IS 'Multi-tenant organizational units';
COMMENT ON COLUMN qms.tenants.settings IS 'Tenant-specific configuration: document numbering, approval policies, etc.';
```

### Users

```sql
CREATE TABLE qms.users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) NOT NULL,
    username        VARCHAR(100) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    display_name    VARCHAR(255),
    avatar_url      VARCHAR(500),
    department      VARCHAR(255),
    job_title       VARCHAR(255),
    employee_id     VARCHAR(50),
    phone           VARCHAR(50),
    status          VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    last_login_at   TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by      UUID REFERENCES qms.users(id),
    updated_by      UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_username UNIQUE (username)
);

CREATE INDEX idx_users_email ON qms.users(email);
CREATE INDEX idx_users_employee_id ON qms.users(employee_id);
```

### User-Tenant Mapping

```sql
CREATE TABLE qms.user_tenant_mappings (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES qms.users(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    role_id         UUID REFERENCES qms.roles(id),
    is_default      BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_user_tenant UNIQUE (user_id, tenant_id)
);

CREATE INDEX idx_user_tenant_user ON qms.user_tenant_mappings(user_id);
CREATE INDEX idx_user_tenant_tenant ON qms.user_tenant_mappings(tenant_id);

COMMENT ON TABLE qms.user_tenant_mappings IS 'Links users to tenants with tenant-scoped roles';
```

### Roles

```sql
CREATE TABLE qms.roles (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    slug            VARCHAR(100) NOT NULL,
    description     TEXT,
    is_system       BOOLEAN NOT NULL DEFAULT false,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_role_tenant_name UNIQUE (tenant_id, name)
);

COMMENT ON COLUMN qms.roles.is_system IS 'System roles cannot be deleted';
COMMENT ON COLUMN qms.roles.tenant_id IS 'NULL for global/system roles';
```

### Permissions

```sql
CREATE TABLE qms.permissions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    resource        VARCHAR(100) NOT NULL,
    action          VARCHAR(50) NOT NULL CHECK (action IN ('create', 'read', 'update', 'delete', 'approve', 'reject', 'assign', 'export', 'import')),
    description     TEXT,
    is_system       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_permission_resource_action UNIQUE (resource, action)
);

CREATE INDEX idx_permissions_resource ON qms.permissions(resource);
```

### Role-Permission Mapping

```sql
CREATE TABLE qms.role_permissions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id         UUID NOT NULL REFERENCES qms.roles(id) ON DELETE CASCADE,
    permission_id   UUID NOT NULL REFERENCES qms.permissions(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_role_permission UNIQUE (role_id, permission_id)
);
```

---

## 3.2 Document Management Context

### Document Categories

```sql
CREATE TABLE qms.document_categories (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    parent_id       UUID REFERENCES qms.document_categories(id),
    name            VARCHAR(255) NOT NULL,
    code_prefix     VARCHAR(20) NOT NULL,
    description     TEXT,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_doc_category_name UNIQUE (tenant_id, name)
);

CREATE INDEX idx_doc_category_tenant ON qms.document_categories(tenant_id);
CREATE INDEX idx_doc_category_parent ON qms.document_categories(parent_id);
```

### Documents

```sql
CREATE TABLE qms.documents (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    category_id         UUID REFERENCES qms.document_categories(id),
    document_number     VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    description         TEXT,
    status              VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN (
        'draft', 'in_review', 'pending_approval', 'approved', 'rejected', 
        'published', 'archived', 'obsolete', 'under_revision'
    )),
    current_version_id  UUID,
    current_version     INTEGER NOT NULL DEFAULT 0,
    owner_id            UUID REFERENCES qms.users(id),
    reviewer_id         UUID REFERENCES qms.users(id),
    approver_id         UUID REFERENCES qms.users(id),
    effective_date      DATE,
    review_due_date     DATE,
    next_review_date    DATE,
    retention_until     DATE,
    tags                TEXT[] NOT NULL DEFAULT '{}',
    workflow_instance_id UUID,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_doc_number UNIQUE (tenant_id, document_number)
);

CREATE INDEX idx_documents_tenant ON qms.documents(tenant_id);
CREATE INDEX idx_documents_status ON qms.documents(status);
CREATE INDEX idx_documents_category ON qms.documents(category_id);
CREATE INDEX idx_documents_owner ON qms.documents(owner_id);
CREATE INDEX idx_documents_number ON qms.documents(document_number);

COMMENT ON TABLE qms.documents IS 'Controlled document master record';
COMMENT ON COLUMN qms.documents.document_number IS 'Auto-generated based on category code prefix and sequence';
```

### Document Versions

```sql
CREATE TABLE qms.document_versions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
    version_number      INTEGER NOT NULL,
    version_label       VARCHAR(20),
    content             JSONB,
    content_format      VARCHAR(20) NOT NULL DEFAULT 'markdown' CHECK (content_format IN ('markdown', 'html', 'pdf', 'docx')),
    file_path           VARCHAR(500),
    file_size           BIGINT,
    file_mime_type      VARCHAR(100),
    change_description  TEXT,
    change_reason       VARCHAR(200),
    created_by          UUID NOT NULL REFERENCES qms.users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_doc_version UNIQUE (document_id, version_number)
);

CREATE INDEX idx_doc_versions_document ON qms.document_versions(document_id);
CREATE INDEX idx_doc_versions_created ON qms.document_versions(created_at DESC);

COMMENT ON TABLE qms.document_versions IS 'Immutable version snapshots';
```

### Document Approvals

```sql
CREATE TABLE qms.document_approvals (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
    document_version_id UUID REFERENCES qms.document_versions(id),
    reviewer_id         UUID REFERENCES qms.users(id),
    approver_id         UUID REFERENCES qms.users(id),
    review_status       VARCHAR(20) CHECK (review_status IN ('pending', 'approved', 'rejected', 'commented')),
    approval_status     VARCHAR(20) CHECK (approval_status IN ('pending', 'approved', 'rejected')),
    review_comments     TEXT,
    approval_comments   TEXT,
    reviewed_at         TIMESTAMPTZ,
    approved_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_doc_approvals_document ON qms.document_approvals(document_id);
CREATE INDEX idx_doc_approvals_reviewer ON qms.document_approvals(reviewers_id);
```

### Document Reviews (Periodic)

```sql
CREATE TABLE qms.document_reviews (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
    scheduled_date      DATE NOT NULL,
    completed_date      DATE,
    status              VARCHAR(20) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'in_progress', 'completed', 'overdue')),
    reviewer_id         UUID REFERENCES qms.users(id),
    review_notes        TEXT,
    outcome             VARCHAR(50),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_doc_reviews_document ON qms.document_reviews(document_id);
CREATE INDEX idx_doc_reviews_status ON qms.document_reviews(status);
CREATE INDEX idx_doc_reviews_scheduled ON qms.document_reviews(scheduled_date);
```

### Document Attachments

```sql
CREATE TABLE qms.document_attachments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
    document_version_id UUID REFERENCES qms.document_versions(id),
    file_name           VARCHAR(255) NOT NULL,
    file_path           VARCHAR(500) NOT NULL,
    file_size           BIGINT NOT NULL,
    mime_type           VARCHAR(100),
    uploaded_by         UUID NOT NULL REFERENCES qms.users(id),
    uploaded_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_doc_attachments_document ON qms.document_attachments(document_id);
```

---

## 3.3 Project Management Context

### Project Types

```sql
CREATE TABLE qms.project_types (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name            VARCHAR(100) NOT NULL,
    code            VARCHAR(50) NOT NULL,
    project_category VARCHAR(30) NOT NULL CHECK (project_category IN ('cae_engineering', 'software_development', 'mixed')),
    workflow_template_id UUID REFERENCES qms.workflow_definitions(id),
    settings        JSONB NOT NULL DEFAULT '{}',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_project_type_code UNIQUE (tenant_id, code)
);
```

### Projects

```sql
CREATE TABLE qms.projects (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    project_type_id     UUID REFERENCES qms.project_types(id),
    project_number      VARCHAR(100) NOT NULL,
    name                VARCHAR(500) NOT NULL,
    description         TEXT,
    customer_name       VARCHAR(255),
    customer_project_ref VARCHAR(100),
    status              VARCHAR(30) NOT NULL DEFAULT 'planning' CHECK (status IN (
        'planning', 'active', 'on_hold', 'completed', 'cancelled', 'closed'
    )),
    priority            VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    project_manager_id  UUID REFERENCES qms.users(id),
    start_date          DATE,
    end_date            DATE,
    actual_start_date   DATE,
    actual_end_date     DATE,
    budget              DECIMAL(15,2),
    currency            VARCHAR(3) DEFAULT 'USD',
    is_hq_project       BOOLEAN NOT NULL DEFAULT false,
    tags                TEXT[] NOT NULL DEFAULT '{}',
    metadata            JSONB NOT NULL DEFAULT '{}',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_project_number UNIQUE (tenant_id, project_number)
);

CREATE INDEX idx_projects_tenant ON qms.projects(tenant_id);
CREATE INDEX idx_projects_status ON qms.projects(status);
CREATE INDEX idx_projects_manager ON qms.projects(project_manager_id);
CREATE INDEX idx_projects_hq ON qms.projects(is_hq_project);
CREATE INDEX idx_projects_customer ON qms.projects(customer_name);

COMMENT ON COLUMN qms.projects.is_hq_project IS 'True if this project supports HQ; false for independent customer projects';
COMMENT ON COLUMN qms.projects.customer_project_ref IS 'Reference to HQ project number when is_hq_project = true';
```

### Project Members

```sql
CREATE TABLE qms.project_members (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id      UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES qms.users(id) ON DELETE CASCADE,
    role            VARCHAR(50) NOT NULL,
    allocation_pct  INTEGER CHECK (allocation_pct >= 0 AND allocation_pct <= 100),
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_project_member UNIQUE (project_id, user_id)
);
```

### Milestones

```sql
CREATE TABLE qms.milestones (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id      UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    target_date     DATE,
    actual_date     DATE,
    status          VARCHAR(30) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'achieved', 'missed', 'cancelled')),
    sort_order      INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_milestones_project ON qms.milestones(project_id);
CREATE INDEX idx_milestones_target ON qms.milestones(target_date);
```

---

## 3.4 Task Management Context

### Tasks

```sql
CREATE TABLE qms.tasks (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    project_id          UUID REFERENCES qms.projects(id),
    milestone_id        UUID REFERENCES qms.milestones(id),
    parent_task_id      UUID REFERENCES qms.tasks(id),
    task_number         VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    description         TEXT,
    status              VARCHAR(30) NOT NULL DEFAULT 'todo' CHECK (status IN (
        'todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled'
    )),
    priority            VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    task_type           VARCHAR(50) CHECK (task_type IN ('cae_analysis', 'design', 'review', 'testing', 'documentation', 'meeting', 'other')),
    assignee_id         UUID REFERENCES qms.users(id),
    reporter_id         UUID REFERENCES qms.users(id),
    estimated_hours     DECIMAL(8,2),
    actual_hours        DECIMAL(8,2),
    start_date          DATE,
    due_date            DATE,
    completed_date      TIMESTAMPTZ,
    tags                TEXT[] NOT NULL DEFAULT '{}',
    metadata            JSONB NOT NULL DEFAULT '{}',
    workflow_instance_id UUID REFERENCES qms.workflow_instances(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_task_number UNIQUE (tenant_id, task_number)
);

CREATE INDEX idx_tasks_tenant ON qms.tasks(tenant_id);
CREATE INDEX idx_tasks_project ON qms.tasks(project_id);
CREATE INDEX idx_tasks_assignee ON qms.tasks(assignee_id);
CREATE INDEX idx_tasks_status ON qms.tasks(status);
CREATE INDEX idx_tasks_due ON qms.tasks(due_date);
CREATE INDEX idx_tasks_parent ON qms.tasks(parent_task_id);
```

### Task Comments

```sql
CREATE TABLE qms.task_comments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id         UUID NOT NULL REFERENCES qms.tasks(id) ON DELETE CASCADE,
    content         TEXT NOT NULL,
    comment_type    VARCHAR(30) DEFAULT 'general' CHECK (comment_type IN ('general', 'review', 'blocker', 'resolved')),
    created_by      UUID NOT NULL REFERENCES qms.users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_comments_task ON qms.task_comments(task_id);
```

### Task Time Entries

```sql
CREATE TABLE qms.task_time_entries (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id         UUID NOT NULL REFERENCES qms.tasks(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES qms.users(id),
    work_date       DATE NOT NULL,
    hours           DECIMAL(5,2) NOT NULL CHECK (hours > 0),
    description     TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_task_time_entries_task ON qms.task_time_entries(task_id);
CREATE INDEX idx_task_time_entries_user ON qms.task_time_entries(user_id);
CREATE INDEX idx_task_time_entries_date ON qms.task_time_entries(work_date);
```

---

## 3.5 Quality Management Context

### CAPA (Corrective and Preventive Actions)

```sql
CREATE TABLE qms.capas (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    capa_number         VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    description         TEXT NOT NULL,
    capa_type           VARCHAR(30) NOT NULL CHECK (capa_type IN ('corrective', 'preventive')),
    source              VARCHAR(50) CHECK (source IN ('audit', 'customer_complaint', 'internal_review', 'process_deviation', 'management_review', 'other')),
    status              VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN (
        'open', 'investigating', 'action_planned', 'in_progress', 'pending_verification', 
        'effectiveness_check', 'closed', 'rejected'
    )),
    severity            VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
    priority            VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    project_id          UUID REFERENCES qms.projects(id),
    owner_id            UUID REFERENCES qms.users(id),
    target_date         DATE,
    actual_close_date   DATE,
    root_cause          TEXT,
    containment_action  TEXT,
    corrective_action   TEXT,
    preventive_action   TEXT,
    effectiveness_result TEXT,
    tags                TEXT[] NOT NULL DEFAULT '{}',
    workflow_instance_id UUID REFERENCES qms.workflow_instances(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_capa_number UNIQUE (tenant_id, capa_number)
);

CREATE INDEX idx_capas_tenant ON qms.capas(tenant_id);
CREATE INDEX idx_capas_status ON qms.capas(status);
CREATE INDEX idx_capas_type ON qms.capas(capa_type);
CREATE INDEX idx_capas_project ON qms.capas(project_id);
CREATE INDEX idx_capas_owner ON qms.capas(owner_id);
```

### Non-Conformance Reports

```sql
CREATE TABLE qms.non_conformances (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    ncr_number          VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    description         TEXT NOT NULL,
    ncr_type            VARCHAR(30) NOT NULL CHECK (ncr_type IN ('product', 'process', 'system', 'supplier')),
    status              VARCHAR(30) NOT NULL DEFAULT 'identified' CHECK (status IN (
        'identified', 'under_investigation', 'action_required', 'action_in_progress', 
        'verification_pending', 'closed', 'escalated'
    )),
    severity            VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
    project_id          UUID REFERENCES qms.projects(id),
    document_id         UUID REFERENCES qms.documents(id),
    detected_by         UUID REFERENCES qms.users(id),
    owner_id            UUID REFERENCES qms.users(id),
    detection_date      DATE NOT NULL,
    target_resolution   DATE,
    actual_resolution   DATE,
    disposition         TEXT,
    tags                TEXT[] NOT NULL DEFAULT '{}',
    workflow_instance_id UUID REFERENCES qms.workflow_instances(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_ncr_number UNIQUE (tenant_id, ncr_number)
);

CREATE INDEX idx_ncr_tenant ON qms.non_conformances(tenant_id);
CREATE INDEX idx_ncr_status ON qms.non_conformances(status);
CREATE INDEX idx_ncr_project ON qms.non_conformances(project_id);
```

### CAPA Action Items

```sql
CREATE TABLE qms.capa_actions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    capa_id             UUID NOT NULL REFERENCES qms.capas(id) ON DELETE CASCADE,
    action_type         VARCHAR(30) NOT NULL CHECK (action_type IN ('correction', 'corrective', 'preventive')),
    description         TEXT NOT NULL,
    assigned_to         UUID REFERENCES qms.users(id),
    due_date            DATE,
    completed_date      TIMESTAMPTZ,
    status              VARCHAR(30) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'verified', 'cancelled')),
    effectiveness_verified BOOLEAN DEFAULT false,
    verification_date   TIMESTAMPTZ,
    verified_by         UUID REFERENCES qms.users(id),
    verification_notes  TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_capa_actions_capa ON qms.capa_actions(capa_id);
CREATE INDEX idx_capa_actions_status ON qms.capa_actions(status);
CREATE INDEX idx_capa_actions_assigned ON qms.capa_actions(assigned_to);
```

---

### Audit Management

```sql
CREATE TABLE qms.audits (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    audit_number        VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    audit_type          VARCHAR(30) NOT NULL CHECK (audit_type IN ('internal', 'external', 'supplier', 'certification', 'process')),
    status              VARCHAR(30) NOT NULL DEFAULT 'planned' CHECK (status IN (
        'planned', 'scheduled', 'in_progress', 'completed', 'closed', 'cancelled'
    )),
    scope               TEXT,
    criteria            TEXT,
    planned_start_date  DATE,
    planned_end_date    DATE,
    actual_start_date   DATE,
    actual_end_date     DATE,
    lead_auditor_id     UUID REFERENCES qms.users(id),
    project_id          UUID REFERENCES qms.projects(id),
    findings_count      INTEGER NOT NULL DEFAULT 0,
    nc_count            INTEGER NOT NULL DEFAULT 0,
    ofi_count           INTEGER NOT NULL DEFAULT 0,
    report_path         VARCHAR(500),
    tags                TEXT[] NOT NULL DEFAULT '{}',
    workflow_instance_id UUID REFERENCES qms.workflow_instances(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_audit_number UNIQUE (tenant_id, audit_number)
);

CREATE INDEX idx_audits_tenant ON qms.audits(tenant_id);
CREATE INDEX idx_audits_status ON qms.audits(status);
CREATE INDEX idx_audits_type ON qms.audits(audit_type);
```

### Audit Team Members

```sql
CREATE TABLE qms.audit_team_members (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    audit_id        UUID NOT NULL REFERENCES qms.audits(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES qms.users(id),
    role            VARCHAR(50) NOT NULL CHECK (role IN ('lead_auditor', 'auditor', 'observer', 'expert')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Audit Checklists

```sql
CREATE TABLE qms.audit_checklists (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    audit_id        UUID NOT NULL REFERENCES qms.audits(id) ON DELETE CASCADE,
    clause_number   VARCHAR(50),
    clause_title    VARCHAR(255) NOT NULL,
    question        TEXT NOT NULL,
    evidence        TEXT,
    finding         VARCHAR(30) CHECK (finding IN ('conform', 'non_conform', 'observation', 'not_assessed')),
    finding_notes   TEXT,
    severity        VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
    auditor_id      UUID REFERENCES qms.users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_checklists_audit ON qms.audit_checklists(audit_id);
CREATE INDEX idx_audit_checklists_finding ON qms.audit_checklists(finding);
```

### Audit Findings

```sql
CREATE TABLE qms.audit_findings (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    audit_id            UUID NOT NULL REFERENCES qms.audits(id) ON DELETE CASCADE,
    checklist_id        UUID REFERENCES qms.audit_checklists(id),
    finding_type        VARCHAR(30) NOT NULL CHECK (finding_type IN ('non_conformity', 'observation', 'opportunity_for_improvement', 'positive_finding')),
    title               VARCHAR(500) NOT NULL,
    description         TEXT NOT NULL,
    iso_clause          VARCHAR(50),
    severity            VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
    root_cause          TEXT,
    corrective_action_required BOOLEAN NOT NULL DEFAULT false,
    corrective_deadline DATE,
    status              VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'verified', 'closed')),
    capa_id             UUID REFERENCES qms.capas(id),
    reported_by         UUID REFERENCES qms.users(id),
    reported_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at           TIMESTAMPTZ,
    closed_by           UUID REFERENCES qms.users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_findings_audit ON qms.audit_findings(audit_id);
CREATE INDEX idx_audit_findings_status ON qms.audit_findings(status);
CREATE INDEX idx_audit_findings_type ON qms.audit_findings(finding_type);
```

---

## 3.6 Training & Competency Context

### Competencies

```sql
CREATE TABLE qms.competencies (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    code            VARCHAR(50) NOT NULL,
    category        VARCHAR(100),
    description     TEXT,
    is_certifiable  BOOLEAN NOT NULL DEFAULT false,
    expiry_months   INTEGER,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_competency_code UNIQUE (tenant_id, code)
);
```

### Competency Matrix

```sql
CREATE TABLE qms.competency_matrix (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Role-Competency Mapping

```sql
CREATE TABLE qms.role_competencies (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    competency_matrix_id UUID NOT NULL REFERENCES qms.competency_matrix(id) ON DELETE CASCADE,
    role_name       VARCHAR(100) NOT NULL,
    competency_id   UUID NOT NULL REFERENCES qms.competencies(id),
    required_level  INTEGER CHECK (required_level BETWEEN 1 AND 5),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_role_competency UNIQUE (competency_matrix_id, role_name, competency_id)
);
```

### Training Programs

```sql
CREATE TABLE qms.training_programs (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name                VARCHAR(255) NOT NULL,
    code                VARCHAR(50) NOT NULL,
    description         TEXT,
    category            VARCHAR(100),
    target_roles        TEXT[],
    competency_ids      UUID[] NOT NULL DEFAULT '{}',
    duration_hours      DECIMAL(5,2),
    is_mandatory        BOOLEAN NOT NULL DEFAULT false,
    recurrence_months   INTEGER,
    status              VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by          UUID REFERENCES qms.users(id),
    updated_by          UUID REFERENCES qms.users(id),
    
    CONSTRAINT uq_training_program_code UNIQUE (tenant_id, code)
);

CREATE INDEX idx_training_programs_tenant ON qms.training_programs(tenant_id);
CREATE INDEX idx_training_programs_status ON qms.training_programs(status);
```

### Training Modules

```sql
CREATE TABLE qms.training_modules (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    program_id          UUID NOT NULL REFERENCES qms.training_programs(id) ON DELETE CASCADE,
    name                VARCHAR(255) NOT NULL,
    description         TEXT,
    content_type        VARCHAR(20) CHECK (content_type IN ('document', 'video', 'quiz', 'workshop', 'ojob')),
    content_path        VARCHAR(500),
    order_index         INTEGER NOT NULL DEFAULT 0,
    duration_minutes    INTEGER,
    passing_score       INTEGER CHECK (passing_score BETWEEN 0 AND 100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_training_modules_program ON qms.training_modules(program_id);
```

### Training Records

```sql
CREATE TABLE qms.training_records (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES qms.users(id),
    program_id          UUID REFERENCES qms.training_programs(id),
    module_id           UUID REFERENCES qms.training_modules(id),
    status              VARCHAR(20) NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed', 'expired', 'failed')),
    started_at          TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ,
    score               INTEGER CHECK (score BETWEEN 0 AND 100),
    passed              BOOLEAN,
    certificate_path    VARCHAR(500),
    trainer_id          UUID REFERENCES qms.users(id),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_training_records_user ON qms.training_records(user_id);
CREATE INDEX idx_training_records_program ON qms.training_records(program_id);
CREATE INDEX idx_training_records_status ON qms.training_records(status);
CREATE INDEX idx_training_records_expires ON qms.training_records(expires_at);
```

### User Competencies

```sql
CREATE TABLE qms.user_competencies (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES qms.users(id),
    competency_id       UUID NOT NULL REFERENCES qms.competencies(id),
    current_level       INTEGER CHECK (current_level BETWEEN 1 AND 5),
    validated_by        UUID REFERENCES qms.users(id),
    validated_at        TIMESTAMPTZ,
    expires_at          TIMESTAMPTZ,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validated', 'expired', 'revoked')),
    evidence_path       VARCHAR(500),
    notes               TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_user_competency UNIQUE (user_id, competency_id)
);

CREATE INDEX idx_user_competencies_user ON qms.user_competencies(user_id);
CREATE INDEX idx_user_competencies_competency ON qms.user_competencies(competency_id);
CREATE INDEX idx_user_competencies_status ON qms.user_competencies(status);
```

---

## 3.7 Knowledge Base Context

### KB Categories

```sql
CREATE TABLE qms.kb_categories (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    parent_id       UUID REFERENCES qms.kb_categories(id),
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    sort_order      INTEGER NOT NULL DEFAULT 0,
    icon            VARCHAR(50),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_kb_category_name UNIQUE (tenant_id, name)
);
```

### KB Articles

```sql
CREATE TABLE qms.articles (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    category_id         UUID REFERENCES qms.kb_categories(id),
    slug                VARCHAR(200) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    summary             TEXT,
    status              VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    current_version_id  UUID,
    current_version     INTEGER NOT NULL DEFAULT 0,
    author_id           UUID REFERENCES qms.users(id),
    reviewer_id         UUID REFERENCES qms.users(id),
    tags                TEXT[] NOT NULL DEFAULT '{}',
    view_count          INTEGER NOT NULL DEFAULT 0,
    helpful_count       INTEGER NOT NULL DEFAULT 0,
    not_helpful_count   INTEGER NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_article_slug UNIQUE (tenant_id, slug)
);

CREATE INDEX idx_articles_tenant ON qms.articles(tenant_id);
CREATE INDEX idx_articles_status ON qms.articles(status);
CREATE INDEX idx_articles_category ON qms.articles(category_id);
CREATE INDEX idx_articles_slug ON qms.articles(slug);
```

### KB Article Versions

```sql
CREATE TABLE qms.article_versions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id          UUID NOT NULL REFERENCES qms.articles(id) ON DELETE CASCADE,
    version_number      INTEGER NOT NULL,
    content             JSONB NOT NULL,
    change_summary      TEXT,
    created_by          UUID NOT NULL REFERENCES qms.users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_article_version UNIQUE (article_id, version_number)
);
```

### Article Comments

```sql
CREATE TABLE qms.article_comments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    article_id      UUID NOT NULL REFERENCES qms.articles(id) ON DELETE CASCADE,
    parent_id       UUID REFERENCES qms.article_comments(id),
    content         TEXT NOT NULL,
    created_by      UUID NOT NULL REFERENCES qms.users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_article_comments_article ON qms.article_comments(article_id);
CREATE INDEX idx_article_comments_parent ON qms.article_comments(parent_id);
```

---

## 3.8 Workflow Engine Context

### Workflow Definitions

```sql
CREATE TABLE qms.workflow_definitions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    name            VARCHAR(255) NOT NULL,
    description     TEXT,
    entity_type     VARCHAR(100) NOT NULL,
    is_active       BOOLEAN NOT NULL DEFAULT true,
    is_system       BOOLEAN NOT NULL DEFAULT false,
    definition      JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by      UUID REFERENCES qms.users(id),
    updated_by      UUID REFERENCES qms.users(id)
);

CREATE INDEX idx_wf_definitions_tenant ON qms.workflow_definitions(tenant_id);
CREATE INDEX idx_wf_definitions_entity ON qms.workflow_definitions(entity_type);

COMMENT ON COLUMN qms.workflow_definitions.definition IS 'Full workflow definition: states, transitions, guards, actions as JSON';
```

### Workflow Instances

```sql
CREATE TABLE qms.workflow_instances (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    definition_id       UUID NOT NULL REFERENCES qms.workflow_definitions(id),
    entity_type         VARCHAR(100) NOT NULL,
    entity_id           UUID NOT NULL,
    current_state       VARCHAR(100) NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'cancelled', 'error')),
    context_data        JSONB NOT NULL DEFAULT '{}',
    started_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ,
    completed_by        UUID REFERENCES qms.users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wf_instances_tenant ON qms.workflow_instances(tenant_id);
CREATE INDEX idx_wf_instances_definition ON qms.workflow_instances(definition_id);
CREATE INDEX idx_wf_instances_entity ON qms.workflow_instances(entity_type, entity_id);
CREATE INDEX idx_wf_instances_status ON qms.workflow_instances(status);
```

### Workflow Transitions (History)

```sql
CREATE TABLE qms.workflow_transitions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    instance_id         UUID NOT NULL REFERENCES qms.workflow_instances(id) ON DELETE CASCADE,
    from_state          VARCHAR(100),
    to_state            VARCHAR(100) NOT NULL,
    transition_name     VARCHAR(100),
    action_taken        VARCHAR(100),
    comments            TEXT,
    performed_by        UUID REFERENCES qms.users(id),
    performed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata            JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX idx_wf_transitions_instance ON qms.workflow_transitions(instance_id);
CREATE INDEX idx_wf_transitions_performed ON qms.workflow_transitions(performed_at DESC);
```

### Workflow Assignments

```sql
CREATE TABLE qms.workflow_assignments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    instance_id         UUID NOT NULL REFERENCES qms.workflow_instances(id) ON DELETE CASCADE,
    assignee_id         UUID REFERENCES qms.users(id),
    assignee_role_id    UUID REFERENCES qms.roles(id),
    state               VARCHAR(100) NOT NULL,
    action              VARCHAR(100) NOT NULL,
    status              VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'completed', 'rejected', 'cancelled')),
    due_date            TIMESTAMPTZ,
    assigned_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at        TIMESTAMPTZ,
    response_comments   TEXT
);

CREATE INDEX idx_wf_assignments_instance ON qms.workflow_assignments(instance_id);
CREATE INDEX idx_wf_assignments_assignee ON qms.workflow_assignments(assignee_id);
CREATE INDEX idx_wf_assignments_status ON qms.workflow_assignments(status);
```

---

## 3.9 Audit Trail Context

### Audit Log

```sql
CREATE TABLE qms.audit_log (
    id                  BIGSERIAL PRIMARY KEY,
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id),
    entity_type         VARCHAR(100) NOT NULL,
    entity_id           UUID NOT NULL,
    action              VARCHAR(30) NOT NULL CHECK (action IN (
        'create', 'update', 'delete', 'approve', 'reject', 'assign', 'unassign',
        'publish', 'archive', 'restore', 'transition', 'comment', 'upload',
        'login', 'logout', 'permission_change', 'role_change'
    )),
    user_id             UUID REFERENCES qms.users(id),
    user_ip             INET,
    user_agent          VARCHAR(500),
    previous_state      JSONB,
    current_state       JSONB,
    changed_fields      TEXT[],
    description         TEXT,
    metadata            JSONB NOT NULL DEFAULT '{}',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_log_tenant ON qms.audit_log(tenant_id);
CREATE INDEX idx_audit_log_entity ON qms.audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_action ON qms.audit_log(action);
CREATE INDEX idx_audit_log_user ON qms.audit_log(user_id);
CREATE INDEX idx_audit_log_created ON qms.audit_log(created_at DESC);

COMMENT ON TABLE qms.audit_log IS 'Immutable append-only audit trail';
COMMENT ON COLUMN qms.audit_log.changed_fields IS 'Array of field names that were modified';
```

---

## 3.10 Notification Context

### Notifications

```sql
CREATE TABLE qms.notifications (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    user_id             UUID NOT NULL REFERENCES qms.users(id),
    type                VARCHAR(50) NOT NULL,
    title               VARCHAR(255) NOT NULL,
    message             TEXT NOT NULL,
    entity_type         VARCHAR(100),
    entity_id           UUID,
    action_url          VARCHAR(500),
    is_read             BOOLEAN NOT NULL DEFAULT false,
    read_at             TIMESTAMPTZ,
    priority            VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    channel             VARCHAR(20) NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'socket')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON qms.notifications(user_id);
CREATE INDEX idx_notifications_read ON qms.notifications(user_id, is_read);
CREATE INDEX idx_notifications_created ON qms.notifications(created_at DESC);
```

---

## 3.11 Row-Level Security (RLS)

```sql
-- Enable RLS on all tenant-scoped tables
ALTER TABLE qms.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.user_tenant_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.capas ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.non_conformances ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.workflow_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.notifications ENABLE ROW LEVEL SECURITY;

-- Sample RLS policy (applied per table)
CREATE POLICY tenant_isolation ON qms.documents
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Policies are applied dynamically; see deployment docs for full RLS setup
```

---

## 3.12 Partitioning Strategy (for large tables)

```sql
-- Audit log partitioning by month for performance
CREATE TABLE qms.audit_log (
    LIKE qms.audit_log INCLUDING DEFAULTS
) PARTITION BY RANGE (created_at);

-- Monthly partitions created via migration script
-- Example:
-- CREATE TABLE qms.audit_log_2025_01 PARTITION OF qms.audit_log
--     FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```
