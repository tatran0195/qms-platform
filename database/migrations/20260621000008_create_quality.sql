-- migrate:up
CREATE TABLE qms.capas (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  capa_number           VARCHAR(100) NOT NULL,
  title                 VARCHAR(500) NOT NULL,
  description           TEXT NOT NULL,
  capa_type             VARCHAR(30) NOT NULL CHECK (capa_type IN ('corrective', 'preventive')),
  source                VARCHAR(50) CHECK (source IN ('audit', 'customer_complaint', 'internal_review', 'process_deviation', 'management_review', 'other')),
  status                VARCHAR(30) NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'investigating', 'action_planned', 'in_progress', 'pending_verification', 'effectiveness_check', 'closed', 'rejected')),
  severity              VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
  priority              VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  project_id            UUID REFERENCES qms.projects(id),
  owner_id              UUID REFERENCES qms.users(id),
  target_date           DATE,
  actual_close_date     DATE,
  root_cause            TEXT,
  containment_action    TEXT,
  corrective_action     TEXT,
  preventive_action     TEXT,
  effectiveness_result  TEXT,
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  workflow_instance_id  UUID,
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id),
  CONSTRAINT uq_capa_number UNIQUE (tenant_id, capa_number)
);

CREATE INDEX idx_capas_tenant ON qms.capas(tenant_id);
CREATE INDEX idx_capas_status ON qms.capas(status);
CREATE INDEX idx_capas_owner ON qms.capas(owner_id);

CREATE TABLE qms.capa_actions (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  capa_id                 UUID NOT NULL REFERENCES qms.capas(id) ON DELETE CASCADE,
  action_type             VARCHAR(30) NOT NULL CHECK (action_type IN ('correction', 'corrective', 'preventive')),
  description             TEXT NOT NULL,
  assigned_to             UUID REFERENCES qms.users(id),
  due_date                DATE,
  completed_date          TIMESTAMPTZ,
  status                  VARCHAR(30) NOT NULL DEFAULT 'planned'
                          CHECK (status IN ('planned', 'in_progress', 'completed', 'verified', 'cancelled')),
  effectiveness_verified  BOOLEAN DEFAULT false,
  verification_date       TIMESTAMPTZ,
  verified_by             UUID REFERENCES qms.users(id),
  verification_notes      TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_capa_actions_capa ON qms.capa_actions(capa_id);
CREATE INDEX idx_capa_actions_assigned ON qms.capa_actions(assigned_to);

CREATE TABLE qms.non_conformances (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  ncr_number            VARCHAR(100) NOT NULL,
  title                 VARCHAR(500) NOT NULL,
  description           TEXT NOT NULL,
  ncr_type              VARCHAR(30) NOT NULL CHECK (ncr_type IN ('product', 'process', 'system', 'supplier')),
  status                VARCHAR(30) NOT NULL DEFAULT 'identified'
                        CHECK (status IN ('identified', 'under_investigation', 'action_required', 'action_in_progress', 'verification_pending', 'closed', 'escalated')),
  severity              VARCHAR(20) CHECK (severity IN ('minor', 'major', 'critical')),
  project_id            UUID REFERENCES qms.projects(id),
  document_id           UUID REFERENCES qms.documents(id),
  detected_by           UUID REFERENCES qms.users(id),
  owner_id              UUID REFERENCES qms.users(id),
  detection_date        DATE NOT NULL,
  target_resolution     DATE,
  actual_resolution     DATE,
  disposition           TEXT,
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  workflow_instance_id  UUID,
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id),
  CONSTRAINT uq_ncr_number UNIQUE (tenant_id, ncr_number)
);

CREATE INDEX idx_ncr_tenant ON qms.non_conformances(tenant_id);
CREATE INDEX idx_ncr_status ON qms.non_conformances(status);

-- migrate:down
DROP TABLE IF EXISTS qms.non_conformances CASCADE;
DROP TABLE IF EXISTS qms.capa_actions CASCADE;
DROP TABLE IF EXISTS qms.capas CASCADE;
