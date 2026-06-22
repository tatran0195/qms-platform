-- migrate:up
-- Deliverables table — tracks project deliverables (P1-2.3 fix: missing table identified in audit)
CREATE TABLE qms.deliverables (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  project_id            UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
  milestone_id          UUID REFERENCES qms.milestones(id),
  title                 VARCHAR(500) NOT NULL,
  description           TEXT,
  deliverable_type      VARCHAR(50) NOT NULL
                        CHECK (deliverable_type IN ('report', 'model', 'simulation_result', 'code', 'dataset', 'drawing', 'specification', 'presentation', 'other')),
  status                VARCHAR(30) NOT NULL DEFAULT 'planned'
                        CHECK (status IN ('planned', 'in_progress', 'under_review', 'approved', 'delivered', 'rejected')),
  document_id           UUID REFERENCES qms.documents(id),
  assignee_id           UUID REFERENCES qms.users(id),
  reviewer_id           UUID REFERENCES qms.users(id),
  due_date              DATE,
  completed_date        DATE,
  version               INTEGER NOT NULL DEFAULT 1,
  file_path             TEXT,
  file_size             BIGINT,
  file_mime_type        VARCHAR(255),
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  metadata              JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id)
);

CREATE INDEX idx_deliverables_tenant ON qms.deliverables(tenant_id);
CREATE INDEX idx_deliverables_project ON qms.deliverables(project_id);
CREATE INDEX idx_deliverables_status ON qms.deliverables(status);
CREATE INDEX idx_deliverables_assignee ON qms.deliverables(assignee_id);
CREATE INDEX idx_deliverables_due ON qms.deliverables(due_date);

-- migrate:down
DROP TABLE IF EXISTS qms.deliverables CASCADE;
