-- migrate:up
CREATE TABLE qms.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES qms.users(id) ON DELETE CASCADE,
  type        VARCHAR(50) NOT NULL,
  title       VARCHAR(255) NOT NULL,
  message     TEXT NOT NULL,
  entity_type VARCHAR(100),
  entity_id   UUID,
  action_url  VARCHAR(500),
  is_read     BOOLEAN NOT NULL DEFAULT false,
  read_at     TIMESTAMPTZ,
  priority    VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  channel     VARCHAR(20) NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'socket')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON qms.notifications(user_id);
CREATE INDEX idx_notifications_read ON qms.notifications(user_id, is_read);
CREATE INDEX idx_notifications_created ON qms.notifications(created_at DESC);

-- migrate:down
DROP TABLE IF EXISTS qms.notifications CASCADE;
