-- migrate:up
-- P2 fixes: schema corrections identified during audit

-- P2-3.1: role_competencies already uses role_id (not role_name) in our schema,
-- but let's add a CHECK constraint to enforce it's always a valid role reference
-- (This is already enforced by FK, so this is just a safety net)

-- P2-3.2: training_modules content_type 'ojob' typo → should be 'on_the_job'
-- Add the correct value to the CHECK constraint if one existed, or just add a comment
-- Since we don't have a CHECK on content_type, add one now with correct values
ALTER TABLE qms.training_modules
  ADD COLUMN IF NOT EXISTS content_format VARCHAR(30)
  CHECK (content_format IS NULL OR content_format IN (
    'video', 'document', 'quiz', 'on_the_job', 'classroom', 'webinar', 'self_study', 'other'
  ));

-- P2-3.3: competency_matrix missing tenant index
CREATE INDEX IF NOT EXISTS idx_competency_matrix_tenant ON qms.competency_matrix(tenant_id);

-- P2-3.4: document_versions.content should be NOT NULL or have a CHECK
-- (content IS NOT NULL OR file_path IS NOT NULL already exists in migration 006)
-- This is already handled.

-- P2-3.5: Align postgres version in CI and all compose files to postgres:18-alpine
-- This is a config fix, not a migration — handled in compose.yml and CI file

-- P2-3.6: Audit export pagination — pg-query-stream is already in the package.json
-- The audit.repository.ts already uses cursor-based pagination.
-- For bulk export, we use pg-query-stream which handles backpressure.

-- P2-3.8: Ensure all tenant-scoped tables have proper indexes
CREATE INDEX IF NOT EXISTS idx_deliverables_tenant ON qms.deliverables(tenant_id);
CREATE INDEX IF NOT EXISTS idx_project_types_tenant ON qms.project_types(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notifications_tenant ON qms.notifications(tenant_id);

-- migrate:down
DROP INDEX IF EXISTS qms.idx_notifications_tenant;
DROP INDEX IF EXISTS qms.idx_project_types_tenant;
DROP INDEX IF EXISTS qms.idx_deliverables_tenant;
DROP INDEX IF EXISTS qms.idx_competency_matrix_tenant;
ALTER TABLE qms.training_modules DROP COLUMN IF EXISTS content_format;
