# 12 — Document Versioning Strategy

## 12.1 Overview

Document versioning ensures **complete traceability** of document changes while maintaining **immutable historical records**. This is critical for ISO 9001 Clause 7.5 (Control of Documented Information).

### Core Principles

1. **Immutable Versions**: Once a version is created, it is never modified.
2. **Sequential Numbering**: Versions follow a predictable, ordered sequence.
3. **Full Content Preservation**: Each version stores the complete content snapshot.
4. **Change Tracking**: Each version records what changed and why.
5. **Revert Capability**: Users can revert to any previous version (creates a new version).

---

## 12.2 Version Numbering Scheme

### Document Versions

```
DRAFT → 0.1, 0.2, 0.3, ... → 1.0 (first published) → 1.1, 1.2, ... → 2.0 (major revision)
```

| Version | Meaning | Example |
|---------|---------|---------|
| `DRAFT 0.x` | Work-in-progress before first publication | `DRAFT 0.1`, `DRAFT 0.3` |
| `Published N.0` | First major published version | `Published 1.0` |
| `Published N.x` | Minor revisions after publication | `Published 1.1`, `Published 1.3` |
| `Published (N+1).0` | Major revision (new publication cycle) | `Published 2.0` |
| `Archived` | Superseded or obsolete version | `Archived 1.0` |

### Version Label Convention

```
{status} {version_number}
```

Examples:
- `DRAFT 0.1`
- `PUBLISHED 1.0`
- `PUBLISHED 1.2`
- `OBSOLETE 2.0`

---

## 12.3 Version Data Model

```sql
-- Document version table
CREATE TABLE qms.document_versions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id         UUID NOT NULL REFERENCES qms.documents(id) ON DELETE CASCADE,
    version_number      INTEGER NOT NULL,
    version_label       VARCHAR(20),
    content             JSONB,
    content_format      VARCHAR(20) NOT NULL DEFAULT 'markdown',
    file_path           VARCHAR(500),
    file_size           BIGINT,
    file_mime_type      VARCHAR(100),
    change_description  TEXT,
    change_reason       VARCHAR(200),
    created_by          UUID NOT NULL REFERENCES qms.users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    CONSTRAINT uq_doc_version UNIQUE (document_id, version_number)
);

-- Supporting indexes
CREATE INDEX idx_doc_versions_document ON qms.document_versions(document_id);
CREATE INDEX idx_doc_versions_created ON qms.document_versions(created_at DESC);
CREATE INDEX idx_doc_versions_label ON qms.document_versions(version_label);
```

### Document Master Table (version reference)

```sql
-- Documents table references current version
ALTER TABLE qms.documents ADD COLUMN current_version_id UUID REFERENCES qms.document_versions(id);
ALTER TABLE qms.documents ADD COLUMN current_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE qms.documents ADD COLUMN previous_version_id UUID REFERENCES qms.document_versions(id);
```

---

## 12.4 Version Lifecycle

```
┌──────────────────────────────────────────────────────────────────┐
│                    DOCUMENT VERSION LIFECYCLE                     │
│                                                                   │
│  1. Create Document ──► Version 0.1 (DRAFT)                      │
│                         │                                         │
│  2. Edit Content    ──► Version 0.2 (DRAFT)                      │
│                         │                                         │
│  3. Submit Review   ──► Version 0.3 (DRAFT - In Review)          │
│                         │                                         │
│  4. Review Comments ──► Changes captured in approval record       │
│                         │                                         │
│  5. Approve         ──► Version 1.0 (PUBLISHED)                  │
│                         │                                         │
│  6. Minor Revision  ──► Version 1.1 (DRAFT → PUBLISHED)          │
│                         │                                         │
│  7. Major Revision  ──► Version 2.0 (DRAFT → PUBLISHED)          │
│                         │                                         │
│  8. Archive         ──► Previous versions marked OBSOLETE         │
│                         │                                         │
│  9. Revert          ──► Creates new version from old content      │
└──────────────────────────────────────────────────────────────────┘
```

---

## 12.5 Version Creation Process

```typescript
// modules/documents/documents.service.ts
async function createDocumentVersion(
  ctx: Context,
  documentId: string,
  input: CreateVersionInput
): Promise<DocumentVersion> {
  return db.transaction(async (tx) => {
    // 1. Get document
    const doc = await tx.query(
      `SELECT * FROM qms.documents WHERE id = $1`,
      [documentId]
    );
    
    if (doc.rows.length === 0) {
      throw new AppError('Document not found', 404);
    }

    // 2. Calculate next version number
    const nextVersion = doc.rows[0].current_version + 1;
    const versionLabel = nextVersion === 1 ? 'PUBLISHED 1.0' : `DRAFT ${nextVersion}.0`;

    // 3. Create new version record
    const version = await tx.query(
      `INSERT INTO qms.document_versions 
       (document_id, version_number, version_label, content, content_format, 
        file_path, file_size, file_mime_type, change_description, change_reason, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        documentId,
        nextVersion,
        versionLabel,
        input.content,
        input.contentFormat || doc.rows[0].content_format,
        input.filePath,
        input.fileSize,
        input.fileMimeType,
        input.changeDescription,
        input.changeReason,
        ctx.get('user').id
      ]
    );

    // 4. Update document master record
    const updatedDoc = await tx.query(
      `UPDATE qms.documents 
       SET current_version_id = $1,
           current_version = $2,
           previous_version_id = $3,
           updated_at = NOW(),
           updated_by = $4
       WHERE id = $5
       RETURNING *`,
      [
        version.rows[0].id,
        nextVersion,
        doc.rows[0].current_version_id,
        ctx.get('user').id,
        documentId
      ]
    );

    // 5. Log audit event
    await logAuditEvent(tx, {
      entityType: 'document_version',
      entityId: version.rows[0].id,
      action: 'create',
      userId: ctx.get('user').id,
      description: `Version ${versionLabel} created for document ${doc.rows[0].document_number}`,
      current_state: { version_number: nextVersion, change_description: input.changeDescription },
    });

    // 6. Publish event
    eventBus.publish({
      type: 'document:version_created',
      aggregateId: documentId,
      aggregateType: 'document',
      tenantId: ctx.get('tenant').id,
      userId: ctx.get('user').id,
      timestamp: new Date().toISOString(),
      payload: {
        version_number: nextVersion,
        version_label: versionLabel,
        change_description: input.changeDescription,
      },
      metadata: {
        correlationId: ctx.get('correlationId'),
        source: 'document-service',
      },
    });

    return version.rows[0];
  });
}
```

---

## 12.6 Version Revert Process

Reverting to a previous version **creates a new version** rather than deleting history:

```typescript
async function revertToVersion(
  ctx: Context,
  documentId: string,
  targetVersionId: string
): Promise<DocumentVersion> {
  return db.transaction(async (tx) => {
    // 1. Get target version
    const targetVersion = await tx.query(
      `SELECT * FROM qms.document_versions WHERE id = $1 AND document_id = $2`,
      [targetVersionId, documentId]
    );

    if (targetVersion.rows.length === 0) {
      throw new AppError('Version not found', 404);
    }

    // 2. Create new version from target content
    const newVersion = await createDocumentVersion(ctx, documentId, {
      content: targetVersion.rows[0].content,
      contentFormat: targetVersion.rows[0].content_format,
      changeDescription: `Reverted to version ${targetVersion.rows[0].version_label}`,
      changeReason: 'version_revert',
    });

    // 3. Reset document status to draft
    await tx.query(
      `UPDATE qms.documents SET status = 'under_revision' WHERE id = $1`,
      [documentId]
    );

    return newVersion;
  });
}
```

---

## 12.7 Storage Strategy

### Content Storage

| Content Type | Storage Method | Max Size |
|-------------|---------------|----------|
| Markdown/HTML | PostgreSQL `JSONB` | 10 MB |
| PDF | Local file system + DB reference | 100 MB |
| DOCX | Local file system + DB reference | 50 MB |
| Images/Attachments | Local file system + DB reference | 25 MB each |

### File Organization

```
storage/
├── documents/
│   └── {tenant_id}/
│       └── {document_id}/
│           ├── versions/
│           │   ├── 1.md              # Version 1 content
│           │   ├── 2.pdf             # Version 2 PDF
│           │   └── 3.docx            # Version 3 DOCX
│           └── attachments/
│               ├── img1.png
│               └── spec_v2.pdf
```

### Storage Service

```typescript
// infrastructure/storage/storage.service.ts
import fs from 'fs/promises';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

export class StorageService {
  private basePath: string;

  constructor(basePath: string) {
    this.basePath = basePath;
  }

  async storeDocumentVersion(
    tenantId: string,
    documentId: string,
    versionNumber: number,
    content: Buffer | string,
    format: string
  ): Promise<{ path: string; size: number }> {
    const dir = path.join(this.basePath, 'documents', tenantId, documentId, 'versions');
    await fs.mkdir(dir, { recursive: true });

    const extension = this.getExtension(format);
    const filename = `${versionNumber}${extension}`;
    const filePath = path.join(dir, filename);

    if (typeof content === 'string') {
      await fs.writeFile(filePath, content, 'utf-8');
    } else {
      await fs.writeFile(filePath, content);
    }

    const stats = await fs.stat(filePath);
    return { path: filePath, size: stats.size };
  }

  async getDocumentVersion(
    tenantId: string,
    documentId: string,
    versionNumber: number,
    format: string
  ): Promise<Buffer | string> {
    const dir = path.join(this.basePath, 'documents', tenantId, documentId, 'versions');
    const extension = this.getExtension(format);
    const filePath = path.join(dir, `${versionNumber}${extension}`);

    if (format === 'markdown' || format === 'html') {
      return fs.readFile(filePath, 'utf-8');
    }

    return fs.readFile(filePath);
  }

  private getExtension(format: string): string {
    const map: Record<string, string> = {
      markdown: '.md',
      html: '.html',
      pdf: '.pdf',
      docx: '.docx',
    };
    return map[format] || '.txt';
  }
}
```

---

## 12.8 Version Diff & Comparison

```typescript
// modules/documents/version-diff.ts
import { diffWords, diffLines } from 'diff';

export function computeVersionDiff(
  oldVersion: DocumentVersion,
  newVersion: DocumentVersion
): VersionDiff {
  if (oldVersion.content_format !== newVersion.content_format) {
    return {
      hasDiff: true,
      message: 'Format changed; cannot compute text diff',
      changes: [],
    };
  }

  const oldContent = oldVersion.content.body || '';
  const newContent = newVersion.content.body || '';

  let changes: DiffChange[] = [];

  if (oldVersion.content_format === 'markdown' || oldVersion.content_format === 'html') {
    // Word-level diff for readability
    const wordDiff = diffWords(oldContent, newContent);
    changes = wordDiff.map(part => ({
      type: part.added ? 'added' : part.removed ? 'removed' : 'unchanged',
      value: part.value,
    }));
  }

  return {
    hasDiff: changes.some(c => c.type !== 'unchanged'),
    changes,
    summary: {
      added: changes.filter(c => c.type === 'added').length,
      removed: changes.filter(c => c.type === 'removed').length,
    },
  };
}
```

---

## 12.9 Version Access Control

| Action | Required Permission | Required Role |
|--------|-------------------|---------------|
| View all versions | `document_versions:read` | Any role with document read access |
| View specific version | `document_versions:read` | Document owner, reviewer, approver |
| Create new version | `documents:update` | Document owner |
| Revert to version | `documents:approve` | QA Manager, Document Approver |
| Delete version | Not allowed | N/A (versions are immutable) |
| Compare versions | `document_versions:read` | Any authenticated user |
| Export version | `documents:export` | QA Manager, Project Manager |

---

## 12.10 Version History UI

```typescript
// components/documents/VersionHistory.tsx
import { Timeline, Badge, Text, Group, Button } from '@mantine/core';
import { useDocumentVersions } from '../../modules/documents/hooks/useDocumentVersions';

export function VersionHistory({ documentId }: { documentId: string }) {
  const { data: versions, isLoading } = useDocumentVersions(documentId);

  if (isLoading) return <SkeletonLoader />;

  return (
    <Timeline>
      {versions?.map((version, index) => (
        <Timeline.Item
          key={version.id}
          title={`Version ${version.version_label}`}
          bullet={<Badge color={version.isCurrent ? 'blue' : 'gray'}>{version.version_number}</Badge>}
        >
          <Group justify="space-between">
            <Text size="sm">{version.change_description}</Text>
            <Text size="xs" c="dimmed">
              {new Date(version.created_at).toLocaleDateString()} by {version.created_by_name}
            </Text>
          </Group>
          {index > 0 && (
            <Button variant="subtle" size="xs" onClick={() => viewDiff(version.id, versions[index - 1].id)}>
              Compare with previous
            </Button>
          )}
          {version.file_path && (
            <Button variant="subtle" size="xs" onClick={() => downloadVersion(version.id)}>
              Download
            </Button>
          )}
        </Timeline.Item>
      ))}
    </Timeline>
  );
}
```
