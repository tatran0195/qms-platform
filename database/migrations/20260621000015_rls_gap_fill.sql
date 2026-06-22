-- migrate:up
-- ─── RLS Gap Fill ──────────────────────────────────────────────────
-- Adds RLS policies for tables missing tenant isolation in migration 012
-- Also adds document_versions, document_attachments, document_categories,
-- and other tables that need tenant scoping

-- Enable RLS on tables that were missing it
ALTER TABLE qms.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.project_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.task_time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.capa_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.training_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.training_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.training_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.competencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.competency_matrix ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.role_competencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.user_competencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.kb_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.article_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.article_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.workflow_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.workflow_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audit_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audit_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audit_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.number_sequences ENABLE ROW LEVEL SECURITY;

-- RLS policies — using tenant_id directly or via parent table join
-- Document-related tables (have tenant_id column)
CREATE POLICY tenant_isolation ON qms.document_versions
  USING (document_id IN (SELECT id FROM qms.documents WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.document_categories
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.document_approvals
  USING (document_id IN (SELECT id FROM qms.documents WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.document_reviews
  USING (document_id IN (SELECT id FROM qms.documents WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.document_attachments
  USING (document_id IN (SELECT id FROM qms.documents WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Project-related tables
CREATE POLICY tenant_isolation ON qms.project_types
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.project_members
  USING (project_id IN (SELECT id FROM qms.projects WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.milestones
  USING (project_id IN (SELECT id FROM qms.projects WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.deliverables
  USING (project_id IN (SELECT id FROM qms.projects WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Task-related tables
CREATE POLICY tenant_isolation ON qms.task_comments
  USING (task_id IN (SELECT id FROM qms.tasks WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.task_time_entries
  USING (task_id IN (SELECT id FROM qms.tasks WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- CAPA actions
CREATE POLICY tenant_isolation ON qms.capa_actions
  USING (capa_id IN (SELECT id FROM qms.capas WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Training tables (have tenant_id)
CREATE POLICY tenant_isolation ON qms.training_programs
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.training_modules
  USING (program_id IN (SELECT id FROM qms.training_programs WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.training_records
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.competencies
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.competency_matrix
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.role_competencies
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.user_competencies
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Knowledge base tables (have tenant_id)
CREATE POLICY tenant_isolation ON qms.kb_categories
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.articles
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.article_versions
  USING (article_id IN (SELECT id FROM qms.articles WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.article_comments
  USING (article_id IN (SELECT id FROM qms.articles WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Workflow sub-tables
CREATE POLICY tenant_isolation ON qms.workflow_transitions
  USING (instance_id IN (SELECT id FROM qms.workflow_instances WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.workflow_assignments
  USING (instance_id IN (SELECT id FROM qms.workflow_instances WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Audit sub-tables
CREATE POLICY tenant_isolation ON qms.audits
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.audit_team_members
  USING (audit_id IN (SELECT id FROM qms.audits WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.audit_checklists
  USING (audit_id IN (SELECT id FROM qms.audits WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

CREATE POLICY tenant_isolation ON qms.audit_findings
  USING (audit_id IN (SELECT id FROM qms.audits WHERE tenant_id = current_setting('app.current_tenant_id')::UUID));

-- Number sequences (tenant-scoped)
CREATE POLICY tenant_isolation ON qms.number_sequences
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- ─── Tenant membership view (security barrier) ─────────────────────
-- Replaces direct user_tenant_mappings access with a view that enforces
-- users can only see mappings for their current tenant
CREATE OR REPLACE VIEW qms.tenant_users AS
SELECT
  utm.user_id,
  utm.tenant_id,
  utm.role_id,
  utm.is_default,
  u.email,
  u.username,
  u.display_name,
  u.status as user_status
FROM qms.user_tenant_mappings utm
JOIN qms.users u ON u.id = utm.user_id
WHERE utm.tenant_id = current_setting('app.current_tenant_id')::UUID;

ALTER VIEW qms.tenant_users SET (security_barrier = true);

-- migrate:down
-- Drop policies and view in reverse order
DROP VIEW IF EXISTS qms.tenant_users;

DO $$ DECLARE
  tbls text[] := ARRAY[
    'document_versions', 'document_categories', 'document_approvals',
    'document_reviews', 'document_attachments', 'project_types',
    'project_members', 'milestones', 'deliverables', 'task_comments',
    'task_time_entries', 'capa_actions', 'training_programs',
    'training_modules', 'training_records', 'competencies',
    'competency_matrix', 'role_competencies', 'user_competencies',
    'kb_categories', 'articles', 'article_versions', 'article_comments',
    'workflow_transitions', 'workflow_assignments', 'audits',
    'audit_team_members', 'audit_checklists', 'audit_findings',
    'number_sequences'
  ];
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON qms.%I', tbl);
    EXECUTE format('ALTER TABLE qms.%I DISABLE ROW LEVEL SECURITY', tbl);
  END LOOP;
END $$;
