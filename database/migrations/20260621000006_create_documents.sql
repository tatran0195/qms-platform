-- migrate:up
CREATE TABLE qms.document_categories (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  parent_id   UUID REFERENCES qms.document_categories(id),
  name        VARCHAR(255) NOT NULL,
  code_prefix VARCHAR(20) NOT NULL,
  description TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_doc_category_name UNIQUE (tenant_id, name)
);

CREATE INDEX idx_doc_category_tenant ON qms.document_categories(tenant_id);
CREATE INDEX idx_doc_category_parent ON qms.document_categories(parent_id);

CREATE TABLE qms.documents (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id             UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  category_id           UUID REFERENCES qms.document_categories(id),
  document_number       VARCHAR(100) NOT NULL,
  title                 VARCHAR(500) NOT NULL,
  description           TEXT,
  status                VARCHAR(30) NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'in_review', 'pending_approval', 'approved', 'rejected', 'published', 'archived', 'obsolete', 'under_revision')),
  current_version_id    UUID,
  current_version       INTEGER NOT NULL DEFAULT 0,
  owner_id              UUID REFERENCES qms.users(id),
  reviewer_id           UUID REFERENCES qms.users(id),
  approver_id           UUID REFERENCES qms.users(id),
  effective_date        DATE,
  review_due_date       DATE,
  next_review_date      DATE,
  retention_until       DATE,
  tags                  TEXT[] NOT NULL DEFAULT '{}',
  workflow_instance_id  UUID,
  version               INTEGER NOT NULL DEFAULT 1,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by            UUID REFERENCES qms.users(id),
  updated_by            UUID REFERENCES qms.users(id),
  CONSTRAINT uq_doc_number UNIQUE (tenant_id, document_number)
);

CREATE INDEX idx_documents_tenant ON qms.documents(tenant_id);
CREATE INDEX idx_documents_status ON qms.documents(status);
CREATE INDEX idx_documents_category ON qms.documents(category_id);
CREATE INDEX idx_documents_owner ON qms.documents(owner_id);
CREATE INDEX idx_documents_number ON qms.documents(document_number);

CREATE TABLE qms.document_versions (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
  version_number      INTEGER NOT NULL,
  version_label       VARCHAR(20),
  content             JSONB,
  content_format      VARCHAR(20) NOT NULL DEFAULT 'markdown'
                      CHECK (content_format IN ('markdown', 'html', 'pdf', 'docx')),
  file_path           VARCHAR(500),
  file_size           BIGINT,
  file_mime_type      VARCHAR(100),
  change_description  TEXT,
  change_reason       VARCHAR(200),
  created_by          UUID NOT NULL REFERENCES qms.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_doc_version UNIQUE (document_id, version_number),
  CONSTRAINT chk_doc_version_content CHECK (content IS NOT NULL OR file_path IS NOT NULL)
);

CREATE INDEX idx_doc_versions_document ON qms.document_versions(document_id);
CREATE INDEX idx_doc_versions_created ON qms.document_versions(created_at DESC);

-- migrate:down
DROP TABLE IF EXISTS qms.document_versions CASCADE;
DROP TABLE IF EXISTS qms.documents CASCADE;
DROP TABLE IF EXISTS qms.document_categories CASCADE;
