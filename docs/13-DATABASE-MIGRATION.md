# 13 — Database Migration Strategy

## 13.1 Overview

Database migrations are managed using **versioned SQL files** (not ORM migrations) for maximum control, auditability, and compatibility with PostgreSQL features like RLS, partitions, and custom types.

> ⚠️ **Version note**: this SAD specifies PostgreSQL 16+. See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.7 for the case to target PostgreSQL 18 (current latest) for new builds instead — it includes parallel GIN index builds, relevant given this schema's heavy JSONB usage (`documents.content`, `workflow_definitions.definition`, `audit_log.metadata`, etc.). If migrating an existing 18.0–18.2 deployment, a required one-time `jsonb_strip_nulls()` volatility fix applies; see the audit doc before running migrations against such an environment.

### Migration Tool
We use **node-pg-migrate** for migration management, which:
- Executes plain SQL files
- Tracks applied migrations in a `pgmigrations` table
- Supports up/down migrations
- Runs within transactions

---

## 13.2 Migration File Convention

```
database/migrations/
├── 001_create_schema.sql
├── 002_create_tenants.sql
├── 003_create_users.sql
├── 004_create_roles_permissions.sql
├── 005_create_user_tenant_mappings.sql
├── 006_create_document_categories.sql
├── 007_create_documents.sql
├── 008_create_document_versions.sql
├── 009_create_document_approvals.sql
├── 010_create_document_reviews.sql
├── 011_create_document_attachments.sql
├── 012_create_project_types.sql
├── 013_create_projects.sql
├── 014_create_project_members.sql
├── 015_create_milestones.sql
├── 016_create_tasks.sql
├── 017_create_task_comments.sql
├── 018_create_task_time_entries.sql
├── 019_create_capas.sql
├── 020_create_capa_actions.sql
├── 021_create_non_conformances.sql
├── 022_create_audits.sql
├── 023_create_audit_team_members.sql
├── 024_create_audit_checklists.sql
├── 025_create_audit_findings.sql
├── 026_create_competencies.sql
├── 027_create_competency_matrix.sql
├── 028_create_role_competencies.sql
├── 029_create_training_programs.sql
├── 030_create_training_modules.sql
├── 031_create_training_records.sql
├── 032_create_user_competencies.sql
├── 033_create_kb_categories.sql
├── 034_create_articles.sql
├── 035_create_article_versions.sql
├── 036_create_article_comments.sql
├── 037_create_workflow_definitions.sql
├── 038_create_workflow_instances.sql
├── 039_create_workflow_transitions.sql
├── 040_create_workflow_assignments.sql
├── 041_create_audit_log.sql
├── 042_create_notifications.sql
├── 043_create_domain_events.sql
├── 044_create_rls_policies.sql
├── 045_create_indexes.sql
├── 046_create_triggers.sql
├── 047_create_functions.sql
├── 048_seed_system_roles.sql
├── 049_seed_default_permissions.sql
├── 050_seed_default_tenant.sql
└── ... (future migrations)
```

---

## 13.3 Migration Runner

```typescript
// scripts/migrate.ts
import { Pool } from 'pg';
import { migrate } from 'node-pg-migrate';
import path from 'path';

async function runMigrations() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  console.log('Running migrations...');

  await migrate({
    pool,
    dir: path.join(__dirname, '../database/migrations'),
    direction: 'up',
    migrationsTable: 'qms_migrations',
    schema: 'qms',
  });

  console.log('Migrations completed successfully.');
  await pool.end();
}

runMigrations().catch(console.error);
```

---

## 13.4 Example Migration File

```sql
-- database/migrations/007_create_documents.sql

CREATE TABLE IF NOT EXISTS qms.documents (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
    category_id         UUID REFERENCES qms.document_categories(id),
    document_number     VARCHAR(100) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    description         TEXT,
    status              VARCHAR(30) NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'in_review', 'pending_approval', 'approved', 'rejected', 
                                          'published', 'archived', 'obsolete', 'under_revision')),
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

-- Rollback
-- DROP TABLE IF EXISTS qms.documents CASCADE;
```

---

## 13.5 RLS Policy Migration

```sql
-- database/migrations/044_create_rls_policies.sql

-- Enable Row-Level Security on all tenant-scoped tables
DO $$ 
DECLARE
    tables text[] := ARRAY[
        'tenants', 'users', 'user_tenant_mappings', 'roles', 'role_permissions',
        'documents', 'document_versions', 'document_approvals', 'document_reviews', 'document_attachments',
        'document_categories',
        'projects', 'project_members', 'milestones', 'project_types',
        'tasks', 'task_comments', 'task_time_entries',
        'capas', 'capa_actions', 'non_conformances',
        'audits', 'audit_team_members', 'audit_checklists', 'audit_findings',
        'training_programs', 'training_modules', 'training_records',
        'competencies', 'competency_matrix', 'role_competencies', 'user_competencies',
        'kb_categories', 'articles', 'article_versions', 'article_comments',
        'workflow_definitions', 'workflow_instances', 'workflow_transitions', 'workflow_assignments',
        'audit_log', 'notifications'
    ];
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE qms.%I ENABLE ROW LEVEL SECURITY', tbl);
    END LOOP;
END $$;

-- Tenant isolation policy template
-- Each table gets a policy that restricts access to the current tenant
CREATE OR REPLACE FUNCTION qms.set_current_tenant(tenant_id UUID)
RETURNS void AS $$
BEGIN
    PERFORM set_config('app.current_tenant_id', tenant_id::text, false);
END;
$$ LANGUAGE plpgsql;

-- Apply RLS policies to all tenant-scoped tables
CREATE POLICY tenant_isolation_documents ON qms.documents
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_tasks ON qms.tasks
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- ... (repeat for all tables)
```

---

## 13.6 Triggers for Audit Timestamps

```sql
-- database/migrations/046_create_triggers.sql

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION qms.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
DO $$ 
DECLARE
    tables text[] := ARRAY[
        'tenants', 'users', 'documents', 'projects', 'tasks', 'capas',
        'audits', 'articles', 'workflow_definitions'
    ];
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format(
            'CREATE TRIGGER set_updated_at BEFORE UPDATE ON qms.%I 
             FOR EACH ROW EXECUTE FUNCTION qms.update_updated_at_column()',
            tbl
        );
    END LOOP;
END $$;

-- Document version auto-increment trigger
CREATE OR REPLACE FUNCTION qms.auto_increment_document_version()
RETURNS TRIGGER AS $$
DECLARE
    max_version INTEGER;
BEGIN
    SELECT COALESCE(MAX(version_number), -1) + 1 
    INTO max_version 
    FROM qms.document_versions 
    WHERE document_id = NEW.document_id;
    
    NEW.version_number = max_version;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_document_version_number
    BEFORE INSERT ON qms.document_versions
    FOR EACH ROW
    EXECUTE FUNCTION qms.auto_increment_document_version();
```

---

## 13.7 Functions and Stored Procedures

```sql
-- database/migrations/047_create_functions.sql

-- Generate document number
CREATE OR REPLACE FUNCTION qms.generate_document_number(
    p_category_id UUID,
    p_tenant_id UUID
) RETURNS VARCHAR(100) AS $$
DECLARE
    v_prefix VARCHAR(20);
    v_sequence INTEGER;
    v_year INTEGER;
BEGIN
    SELECT code_prefix INTO v_prefix 
    FROM qms.document_categories 
    WHERE id = p_category_id;
    
    v_year := EXTRACT(YEAR FROM NOW());
    
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(document_number FROM '\d+$') AS INTEGER)
    ), 0) + 1 INTO v_sequence
    FROM qms.documents
    WHERE category_id = p_category_id 
      AND tenant_id = p_tenant_id
      AND document_number LIKE v_prefix || '%';
    
    RETURN v_prefix || '-' || v_year || '-' || LPAD(v_sequence::text, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- Generate project number
CREATE OR REPLACE FUNCTION qms.generate_project_number(
    p_tenant_id UUID
) RETURNS VARCHAR(100) AS $$
DECLARE
    v_sequence INTEGER;
    v_year INTEGER;
    v_prefix VARCHAR(10);
BEGIN
    v_year := EXTRACT(YEAR FROM NOW());
    v_prefix := 'PRJ';
    
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(project_number FROM '\d+$') AS INTEGER)
    ), 0) + 1 INTO v_sequence
    FROM qms.projects
    WHERE tenant_id = p_tenant_id;
    
    RETURN v_prefix || '-' || v_year || '-' || LPAD(v_sequence::text, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- Generate CAPA number
CREATE OR REPLACE FUNCTION qms.generate_capa_number(
    p_tenant_id UUID,
    p_capa_type VARCHAR(30)
) RETURNS VARCHAR(100) AS $$
DECLARE
    v_sequence INTEGER;
    v_year INTEGER;
    v_prefix VARCHAR(10);
BEGIN
    v_year := EXTRACT(YEAR FROM NOW());
    v_prefix := CASE p_capa_type 
        WHEN 'corrective' THEN 'CAR'
        WHEN 'preventive' THEN 'PAR'
        ELSE 'CAPA'
    END;
    
    SELECT COALESCE(MAX(
        CAST(SUBSTRING(capa_number FROM '\d+$') AS INTEGER)
    ), 0) + 1 INTO v_sequence
    FROM qms.capas
    WHERE tenant_id = p_tenant_id;
    
    RETURN v_prefix || '-' || v_year || '-' || LPAD(v_sequence::text, 4, '0');
END;
$$ LANGUAGE plpgsql;
```

---

## 13.8 Seed Data

```sql
-- database/migrations/049_seed_default_permissions.sql

-- System permissions (global, not tenant-scoped)
INSERT INTO qms.permissions (resource, action, description) VALUES
('users', 'create', 'Create new user accounts'),
('users', 'read', 'View user accounts'),
('users', 'update', 'Update user accounts'),
('users', 'delete', 'Delete user accounts'),
('users', 'export', 'Export user data'),
('roles', 'create', 'Create roles'),
('roles', 'read', 'View roles'),
('roles', 'update', 'Update roles'),
('roles', 'delete', 'Delete roles'),
('documents', 'create', 'Create documents'),
('documents', 'read', 'View documents'),
('documents', 'update', 'Update documents'),
('documents', 'delete', 'Delete documents'),
('documents', 'approve', 'Approve documents'),
('documents', 'reject', 'Reject documents'),
('documents', 'export', 'Export documents'),
('documents', 'publish', 'Publish documents'),
('documents', 'archive', 'Archive documents'),
('projects', 'create', 'Create projects'),
('projects', 'read', 'View projects'),
('projects', 'update', 'Update projects'),
('projects', 'delete', 'Delete projects'),
('projects', 'export', 'Export projects'),
('tasks', 'create', 'Create tasks'),
('tasks', 'read', 'View tasks'),
('tasks', 'update', 'Update tasks'),
('tasks', 'delete', 'Delete tasks'),
('tasks', 'assign', 'Assign tasks'),
('tasks', 'export', 'Export tasks'),
('capas', 'create', 'Create CAPAs'),
('capas', 'read', 'View CAPAs'),
('capas', 'update', 'Update CAPAs'),
('capas', 'approve', 'Approve CAPAs'),
('capas', 'reject', 'Reject CAPAs'),
('capas', 'close', 'Close CAPAs'),
('capas', 'export', 'Export CAPAs'),
('ncrs', 'create', 'Create NCRs'),
('ncrs', 'read', 'View NCRs'),
('ncrs', 'update', 'Update NCRs'),
('ncrs', 'escalate', 'Escalate NCRs'),
('ncrs', 'resolve', 'Resolve NCRs'),
('audits', 'create', 'Create audits'),
('audits', 'read', 'View audits'),
('audits', 'update', 'Update audits'),
('audits', 'close', 'Close audits'),
('audits', 'export', 'Export audits'),
('audit_findings', 'create', 'Create audit findings'),
('audit_findings', 'read', 'View audit findings'),
('audit_findings', 'update', 'Update audit findings'),
('training_programs', 'create', 'Create training programs'),
('training_programs', 'read', 'View training programs'),
('training_programs', 'update', 'Update training programs'),
('training_programs', 'delete', 'Delete training programs'),
('training_records', 'create', 'Create training records'),
('training_records', 'read', 'View training records'),
('training_records', 'update', 'Update training records'),
('competencies', 'create', 'Create competencies'),
('competencies', 'read', 'View competencies'),
('competencies', 'update', 'Update competencies'),
('kb_articles', 'create', 'Create KB articles'),
('kb_articles', 'read', 'View KB articles'),
('kb_articles', 'update', 'Update KB articles'),
('kb_articles', 'delete', 'Delete KB articles'),
('kb_articles', 'publish', 'Publish KB articles'),
('workflows', 'create', 'Create workflow definitions'),
('workflows', 'read', 'View workflow definitions'),
('workflows', 'update', 'Update workflow definitions'),
('workflows', 'delete', 'Delete workflow definitions'),
('workflow_instances', 'read', 'View workflow instances'),
('workflow_instances', 'transition', 'Perform workflow transitions'),
('audit_log', 'read', 'View audit log'),
('audit_log', 'export', 'Export audit log'),
('reports', 'read', 'View reports'),
('reports', 'export', 'Export reports'),
('settings', 'read', 'View settings'),
('settings', 'update', 'Update settings');
```

---

## 13.9 Deployment Migration Process

```bash
#!/bin/bash
# scripts/deploy-migrations.sh

set -e

echo "=== QMS Platform Database Migration ==="
echo "Timestamp: $(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# Load environment
source .env

# Run migrations
pnpm tsx scripts/migrate.ts

# Verify migration
echo "Verifying migration..."
psql $DATABASE_URL -c "SELECT * FROM qms.pgmigrations ORDER BY id DESC LIMIT 5;"

# Run post-migration checks
echo "Running post-migration checks..."
psql $DATABASE_URL -c "SELECT COUNT(*) as table_count FROM information_schema.tables WHERE table_schema = 'qms';"
psql $DATABASE_URL -c "SELECT COUNT(*) as index_count FROM pg_indexes WHERE schemaname = 'qms';"

echo "=== Migration Complete ==="
```

---

## 13.10 Migration Rollback Strategy

```bash
#!/bin/bash
# scripts/rollback-migration.sh

set -e

echo "=== Rolling back last migration ==="

# Get last migration
LAST_MIGRATION=$(psql $DATABASE_URL -t -c "SELECT id FROM qms.pgmigrations ORDER BY id DESC LIMIT 1;")

if [ -z "$LAST_MIGRATION" ]; then
    echo "No migrations to rollback."
    exit 1
fi

echo "Rolling back migration: $LAST_MIGRATION"

# Run rollback
pnpm tsx scripts/migrate.ts down

echo "=== Rollback Complete ==="
```

---

## 13.11 Migration Best Practices

1. **Never modify existing migrations**: Always create new migrations for changes.
2. **Test migrations in staging**: Always test against a production-like database.
3. **Include rollback SQL**: Every migration should have a corresponding rollback.
4. **Use transactions**: Wrap DDL in transactions for atomicity.
5. **Index creation**: Create indexes `CONCURRENTLY` in production to avoid locks.
6. **Data migrations**: Separate schema changes from data migrations.
7. **Monitor performance**: Check query plans after index changes.
8. **Backup before migration**: Always backup production before running migrations.
