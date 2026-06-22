-- migrate:up
CREATE TABLE qms.workflow_definitions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  name        VARCHAR(255) NOT NULL,
  description TEXT,
  entity_type VARCHAR(100) NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  is_system   BOOLEAN NOT NULL DEFAULT false,
  definition  JSONB NOT NULL,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by  UUID REFERENCES qms.users(id),
  updated_by  UUID REFERENCES qms.users(id)
);

CREATE INDEX idx_wf_definitions_tenant ON qms.workflow_definitions(tenant_id);
CREATE INDEX idx_wf_definitions_entity ON qms.workflow_definitions(entity_type);

CREATE TABLE qms.workflow_instances (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id     UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  definition_id UUID NOT NULL REFERENCES qms.workflow_definitions(id),
  entity_type   VARCHAR(100) NOT NULL,
  entity_id     UUID NOT NULL,
  current_state VARCHAR(100) NOT NULL,
  status        VARCHAR(20) NOT NULL DEFAULT 'running'
                CHECK (status IN ('running', 'completed', 'cancelled', 'error')),
  context_data  JSONB NOT NULL DEFAULT '{}',
  started_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at  TIMESTAMPTZ,
  completed_by  UUID REFERENCES qms.users(id),
  version       INTEGER NOT NULL DEFAULT 1,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wf_instances_tenant ON qms.workflow_instances(tenant_id);
CREATE INDEX idx_wf_instances_entity ON qms.workflow_instances(entity_type, entity_id);

CREATE TABLE qms.workflow_transitions (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  instance_id      UUID NOT NULL REFERENCES qms.workflow_instances(id) ON DELETE CASCADE,
  from_state       VARCHAR(100),
  to_state         VARCHAR(100) NOT NULL,
  transition_name  VARCHAR(100),
  action_taken     VARCHAR(100),
  comments         TEXT,
  performed_by     UUID REFERENCES qms.users(id),
  performed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata         JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX idx_wf_transitions_instance ON qms.workflow_transitions(instance_id);

CREATE TABLE qms.workflow_assignments (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  instance_id        UUID NOT NULL REFERENCES qms.workflow_instances(id) ON DELETE CASCADE,
  assignee_id        UUID REFERENCES qms.users(id),
  assignee_role_id   UUID REFERENCES qms.roles(id),
  state              VARCHAR(100) NOT NULL,
  action             VARCHAR(100) NOT NULL,
  status             VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'accepted', 'completed', 'rejected', 'cancelled')),
  due_date           TIMESTAMPTZ,
  assigned_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at       TIMESTAMPTZ,
  response_comments  TEXT
);

CREATE INDEX idx_wf_assignments_instance ON qms.workflow_assignments(instance_id);
CREATE INDEX idx_wf_assignments_assignee ON qms.workflow_assignments(assignee_id);

-- migrate:down
DROP TABLE IF EXISTS qms.workflow_assignments CASCADE;
DROP TABLE IF EXISTS qms.workflow_transitions CASCADE;
DROP TABLE IF EXISTS qms.workflow_instances CASCADE;
DROP TABLE IF EXISTS qms.workflow_definitions CASCADE;
