-- migrate:up
CREATE TABLE qms.users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email           VARCHAR(255) NOT NULL,
  username        VARCHAR(100) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  display_name    VARCHAR(255),
  avatar_url      VARCHAR(500),
  department      VARCHAR(255),
  job_title       VARCHAR(255),
  employee_id     VARCHAR(50),
  phone           VARCHAR(50),
  status          VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  version         INTEGER NOT NULL DEFAULT 1,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      UUID REFERENCES qms.users(id),
  updated_by      UUID REFERENCES qms.users(id),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT uq_users_username UNIQUE (username)
);

CREATE INDEX idx_users_email ON qms.users(email);
CREATE INDEX idx_users_employee_id ON qms.users(employee_id);

-- SECURITY-BARRIER VIEW for tenant-scoped user access
-- Fixes: P0-1.3 (users table has no tenant_id, RLS cannot apply directly)
CREATE VIEW qms.tenant_users WITH (security_barrier = true) AS
SELECT
  u.id,
  u.email,
  u.username,
  u.display_name,
  u.avatar_url,
  u.department,
  u.job_title,
  u.employee_id,
  u.phone,
  u.status,
  u.last_login_at,
  u.created_at,
  u.updated_at,
  utm.tenant_id,
  utm.role_id,
  utm.is_default
FROM qms.users u
INNER JOIN qms.user_tenant_mappings utm ON u.id = utm.user_id
WHERE utm.tenant_id = current_setting('app.current_tenant_id')::UUID;

-- migrate:down
DROP VIEW IF EXISTS qms.tenant_users;
DROP TABLE IF EXISTS qms.users CASCADE;
