-- migrate:up
-- ─── Row-Level Security ──────────────────────────────────────────────
-- Enable RLS on all tenant-scoped tables (EXCEPT users — uses security-barrier view instead)

ALTER TABLE qms.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.user_tenant_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.capas ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.non_conformances ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.workflow_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.workflow_instances ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.domain_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE qms.notifications ENABLE ROW LEVEL SECURITY;

-- Helper function: set tenant context (transaction-scoped!)
-- Fixes: P1-2.8 (is_local=true prevents cross-request leakage)
CREATE OR REPLACE FUNCTION qms.set_current_tenant(p_tenant_id UUID)
RETURNS void AS $$
BEGIN
  PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
END;
$$ LANGUAGE plpgsql;

-- RLS policies for tenant-scoped tables
CREATE POLICY tenant_isolation ON qms.documents
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.tasks
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.projects
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.capas
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.non_conformances
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.audit_log
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.domain_events
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.notifications
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.workflow_definitions
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation ON qms.workflow_instances
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- ─── Triggers ────────────────────────────────────────────────────────

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION qms.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to all tables with that column
DO $$
DECLARE
  tables text[] := ARRAY[
    'tenants', 'users', 'roles', 'document_categories',
    'documents', 'document_approvals', 'document_reviews',
    'project_types', 'projects', 'milestones',
    'tasks', 'task_comments', 'task_time_entries',
    'capas', 'capa_actions', 'non_conformances',
    'workflow_definitions', 'workflow_instances'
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

-- migrate:down
-- (Triggers and policies would be dropped in reverse order in production)
