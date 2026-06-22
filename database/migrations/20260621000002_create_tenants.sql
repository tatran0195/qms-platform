-- migrate:up
CREATE TABLE qms.tenants (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(255) NOT NULL,
  slug        VARCHAR(100) NOT NULL UNIQUE,
  code        VARCHAR(50) NOT NULL UNIQUE,
  status      VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  settings    JSONB NOT NULL DEFAULT '{}',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tenants_slug ON qms.tenants(slug);
CREATE INDEX idx_tenants_code ON qms.tenants(code);

COMMENT ON TABLE qms.tenants IS 'Multi-tenant organizational units';
COMMENT ON COLUMN qms.tenants.settings IS 'Tenant-specific configuration: document numbering, approval policies, etc.';

-- migrate:down
DROP TABLE IF EXISTS qms.tenants CASCADE;
