-- migrate:up
CREATE TABLE qms.roles (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID REFERENCES qms.tenants(id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(100) NOT NULL,
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT false,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_role_tenant_name UNIQUE (tenant_id, name)
);

CREATE TABLE qms.permissions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource    VARCHAR(100) NOT NULL,
  action      VARCHAR(50) NOT NULL CHECK (action IN ('create', 'read', 'update', 'delete', 'approve', 'reject', 'assign', 'export', 'import', 'admin')),
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_permission_resource_action UNIQUE (resource, action)
);

CREATE TABLE qms.role_permissions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  role_id         UUID NOT NULL REFERENCES qms.roles(id) ON DELETE CASCADE,
  permission_id   UUID NOT NULL REFERENCES qms.permissions(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_role_permission UNIQUE (role_id, permission_id)
);

-- migrate:down
DROP TABLE IF EXISTS qms.role_permissions CASCADE;
DROP TABLE IF EXISTS qms.permissions CASCADE;
DROP TABLE IF EXISTS qms.roles CASCADE;
