-- migrate:up
CREATE TABLE qms.user_tenant_mappings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES qms.users(id) ON DELETE CASCADE,
  tenant_id   UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  role_id     UUID REFERENCES qms.roles(id),
  is_default  BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_tenant UNIQUE (user_id, tenant_id)
);

CREATE INDEX idx_user_tenant_user ON qms.user_tenant_mappings(user_id);
CREATE INDEX idx_user_tenant_tenant ON qms.user_tenant_mappings(tenant_id);

-- migrate:down
DROP TABLE IF EXISTS qms.user_tenant_mappings CASCADE;
