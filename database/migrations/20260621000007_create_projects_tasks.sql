-- migrate:up
CREATE TABLE qms.project_types (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  name                  VARCHAR(100) NOT NULL,
  code                  VARCHAR(50) NOT NULL,
  project_category      VARCHAR(30) NOT NULL CHECK (project_category IN ('cae_engineering', 'software_development', 'mixed')),
  workflow_template_id  UUID,
  settings              JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_project_type_code UNIQUE (tenant_id, code)
);

CREATE TABLE qms.projects (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  project_type_id       UUID REFERENCES qms.project_types(id),
  project_number        VARCHAR(100) NOT NULL,
  name                  VARCHAR(500) NOT NULL,
  description           TEXT,
  customer_name         VARCHAR(255),
  customer_project_ref  VARCHAR(100),
  status                VARCHAR(30) NOT NULL DEFAULT 'planning'
                        CHECK (status IN ('planning', 'active', 'on_hold', 'completed', 'cancelled', 'closed')),
  priority              VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  project_manager_id    UUID REFERENCES qms.users(id),
  start_date            DATE,
  end_date              DATE,
  actual_start_date     DATE,
  actual_end_date       DATE,
  budget                DECIMAL(15,2),
  currency              VARCHAR(3) DEFAULT 'USD',
  is_hq_project         BOOLEAN NOT NULL DEFAULT false,
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  metadata              JSONB NOT NULL DEFAULT '{}',
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id),
  CONSTRAINT uq_project_number UNIQUE (tenant_id, project_number)
);

CREATE INDEX idx_projects_tenant ON qms.projects(tenant_id);
CREATE INDEX idx_projects_status ON qms.projects(status);
CREATE INDEX idx_projects_manager ON qms.projects(project_manager_id);

CREATE TABLE qms.project_members (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES qms.users(id) ON DELETE CASCADE,
  role            VARCHAR(50) NOT NULL,
  allocation_pct  INTEGER CHECK (allocation_pct >= 0 AND allocation_pct <= 100),
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_project_member UNIQUE (project_id, user_id)
);

CREATE TABLE qms.milestones (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id      UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  description     TEXT,
  target_date     DATE,
  actual_date     DATE,
  status          VARCHAR(30) NOT NULL DEFAULT 'planned'
                  CHECK (status IN ('planned', 'in_progress', 'achieved', 'missed', 'cancelled')),
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE qms.tasks (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  project_id            UUID REFERENCES qms.projects(id),
  milestone_id          UUID REFERENCES qms.milestones(id),
  parent_task_id        UUID REFERENCES qms.tasks(id),
  task_number           VARCHAR(100) NOT NULL,
  title                 VARCHAR(500) NOT NULL,
  description           TEXT,
  status                VARCHAR(30) NOT NULL DEFAULT 'todo'
                        CHECK (status IN ('todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled')),
  priority              VARCHAR(20) CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  task_type             VARCHAR(50) CHECK (task_type IN ('cae_analysis', 'design', 'review', 'testing', 'documentation', 'meeting', 'other')),
  assignee_id           UUID REFERENCES qms.users(id),
  reporter_id           UUID REFERENCES qms.users(id),
  estimated_hours       DECIMAL(8,2),
  actual_hours          DECIMAL(8,2),
  start_date            DATE,
  due_date              DATE,
  completed_date        TIMESTAMPTZ,
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  metadata              JSONB NOT NULL DEFAULT '{}',
  workflow_instance_id  UUID,
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id),
  CONSTRAINT uq_task_number UNIQUE (tenant_id, task_number)
);

CREATE INDEX idx_tasks_tenant ON qms.tasks(tenant_id);
CREATE INDEX idx_tasks_project ON qms.tasks(project_id);
CREATE INDEX idx_tasks_assignee ON qms.tasks(assignee_id);
CREATE INDEX idx_tasks_status ON qms.tasks(status);
CREATE INDEX idx_tasks_due ON qms.tasks(due_date);
CREATE INDEX idx_tasks_parent ON qms.tasks(parent_task_id);

-- migrate:down
DROP TABLE IF EXISTS qms.tasks CASCADE;
DROP TABLE IF EXISTS qms.milestones CASCADE;
DROP TABLE IF EXISTS qms.project_members CASCADE;
DROP TABLE IF EXISTS qms.projects CASCADE;
DROP TABLE IF EXISTS qms.project_types CASCADE;
