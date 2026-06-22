-- migrate:up
-- Audit log: PARTITIONED from the start (fixes P1-2.4 circular definition)
-- Uses IDENTITY column instead of BIGSERIAL (required for partitioned tables in PG18)
CREATE TABLE qms.audit_log (
  id              BIGINT GENERATED ALWAYS AS IDENTITY,
  tenant_id       UUID NOT NULL REFERENCES qms.tenants(id),
  entity_type     VARCHAR(100) NOT NULL,
  entity_id       UUID NOT NULL,
  action          VARCHAR(30) NOT NULL
                  CHECK (action IN ('create', 'update', 'delete', 'approve', 'reject', 'assign', 'unassign', 'publish', 'archive', 'restore', 'transition', 'comment', 'upload', 'login', 'logout', 'permission_change', 'role_change')),
  user_id         UUID REFERENCES qms.users(id),
  user_ip         INET,
  user_agent      VARCHAR(500),
  previous_state  JSONB,
  current_state   JSONB,
  changed_fields  TEXT[],
  description     TEXT,
  correlation_id  UUID,
  metadata        JSONB NOT NULL DEFAULT '{}',
  signature       VARCHAR(255),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Create initial partitions
CREATE TABLE qms.audit_log_2026_06 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE qms.audit_log_2026_07 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE qms.audit_log_2026_08 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE qms.audit_log_2026_09 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE qms.audit_log_default PARTITION OF qms.audit_log DEFAULT;

CREATE INDEX idx_audit_log_tenant ON qms.audit_log(tenant_id);
CREATE INDEX idx_audit_log_entity ON qms.audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_action ON qms.audit_log(action);
CREATE INDEX idx_audit_log_user ON qms.audit_log(user_id);
CREATE INDEX idx_audit_log_created ON qms.audit_log(created_at DESC);

-- Domain events table
CREATE TABLE qms.domain_events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type      VARCHAR(100) NOT NULL,
  aggregate_type  VARCHAR(100) NOT NULL,
  aggregate_id    UUID NOT NULL,
  tenant_id       UUID NOT NULL REFERENCES qms.tenants(id),
  user_id         UUID,
  payload         JSONB NOT NULL,
  metadata        JSONB NOT NULL,
  correlation_id  UUID,
  causation_id    UUID,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_domain_events_aggregate ON qms.domain_events(aggregate_type, aggregate_id);
CREATE INDEX idx_domain_events_type ON qms.domain_events(event_type);
CREATE INDEX idx_domain_events_tenant ON qms.domain_events(tenant_id);
CREATE INDEX idx_domain_events_created ON qms.domain_events(created_at DESC);

-- Number sequences (atomic, race-free document/CAPA/project numbering)
CREATE TABLE qms.number_sequences (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id     UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  sequence_key  VARCHAR(100) NOT NULL,
  prefix        VARCHAR(20) NOT NULL,
  current_val   INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_number_sequence UNIQUE (tenant_id, sequence_key)
);

-- migrate:down
DROP TABLE IF EXISTS qms.number_sequences CASCADE;
DROP TABLE IF EXISTS qms.domain_events CASCADE;
DROP TABLE IF EXISTS qms.audit_log CASCADE;
