// Document Service — uses Kysely for type-safe, injection-proof queries
// Fixes: P0-1.1 (SQL injection), P0-1.2 (audit in transaction), P1-2.2 (optimistic concurrency)
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError } from '../../shared/middleware/error.middleware.js';
import type { CreateDocumentInput, UpdateDocumentInput } from '@qms/shared-types';
import { v4 as uuidv4 } from 'uuid';
import * as Diff from 'diff';

export class DocumentService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateDocumentInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      // 1. Generate document number (atomic)
      const docNumber = await this.generateDocumentNumber(
        trx,
        tenantId,
        input.categoryId,
      );

      // 2. Create document record
      const doc = await trx
        .insertInto('documents')
        .values({
          tenant_id: tenantId,
          category_id: input.categoryId,
          document_number: docNumber,
          title: input.title,
          description: input.description || null,
          status: 'draft',
          current_version: 0,
          owner_id: userId,
          reviewer_id: input.reviewerId || null,
          approver_id: input.approverId || null,
          tags: input.tags,
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!doc) throw new AppError('Failed to create document', 500);

      // 3. Create initial version
      const version = await trx
        .insertInto('document_versions')
        .values({
          document_id: doc.id,
          version_number: 0,
          version_label: 'DRAFT 0.1',
          content: { format: input.content.format, body: input.content.body },
          content_format: input.content.format,
          change_description: 'Initial draft',
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      // 4. Update document with current version reference
      await trx
        .updateTable('documents')
        .set({
          current_version_id: version?.id,
          current_version: 0,
        })
        .where('id', '=', doc.id)
        .execute();

      // 5. Audit log — IN THE SAME TRANSACTION
      await auditService.log(trx, {
        tenantId,
        entityType: 'document',
        entityId: doc.id,
        action: 'create',
        userId,
        currentState: { documentNumber: docNumber, title: doc.title, status: 'draft' },
        description: `Document ${docNumber} created`,
        correlationId,
      });

      return doc;
    });
  }

  async findById(tenantId: string, documentId: string) {
    const db = getDb();
    const doc = await db
      .selectFrom('documents')
      .where('id', '=', documentId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!doc) throw new NotFoundError('Document');
    return doc;
  }

  async list(tenantId: string, filters: { status?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('documents')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    if (filters.status) {
      query = query.where('status', '=', filters.status);
    }

    const data = await query.selectAll().execute();

    let countQuery = db
      .selectFrom('documents')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.status) {
      countQuery = countQuery.where('status', '=', filters.status);
    }

    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return {
      data,
      meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async update(
    tenantId: string,
    documentId: string,
    userId: string,
    input: UpdateDocumentInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      // 1. Get current state
      const previous = await trx
        .selectFrom('documents')
        .where('id', '=', documentId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('Document');

      // 2. Optimistic concurrency check
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError(
          `Document was modified by another user. Expected version ${expectedVersion}, current is ${previous.version}.`,
        );
      }

      // 3. Update with version increment
      const updated = await trx
        .updateTable('documents')
        .set({
          title: input.title || previous.title,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', documentId)
        .where('version', '=', expectedVersion) // double-check in DB
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new ConcurrencyError('Document was modified by another user during update.');
      }

      // 4. Calculate changed fields
      const changedFields = Object.keys(input).filter(
        (key) =>
          JSON.stringify((previous as any)[key]) !==
          JSON.stringify((updated as any)[key]),
      );

      // 5. Audit log
      await auditService.log(trx, {
        tenantId,
        entityType: 'document',
        entityId: documentId,
        action: 'update',
        userId,
        previousState: { title: previous.title, status: previous.status, version: previous.version },
        currentState: { title: updated.title, status: updated.status, version: updated.version },
        changedFields,
        description: `Document ${previous.document_number} updated`,
        correlationId,
      });

      return updated;
    });
  }

  async submitForReview(
    tenantId: string,
    documentId: string,
    userId: string,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const doc = await trx
        .selectFrom('documents')
        .where('id', '=', documentId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!doc) throw new NotFoundError('Document');
      if (doc.version !== expectedVersion) {
        throw new ConcurrencyError('Document was modified by another user.');
      }
      if (doc.status !== 'draft' && doc.status !== 'rejected') {
        throw new AppError('Document cannot be submitted from current state', 400, 'DOC_003');
      }

      const updated = await trx
        .updateTable('documents')
        .set({
          status: 'in_review',
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', documentId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      await auditService.log(trx, {
        tenantId,
        entityType: 'document',
        entityId: documentId,
        action: 'transition',
        userId,
        previousState: { status: doc.status },
        currentState: { status: 'in_review' },
        changedFields: ['status'],
        description: `Document ${doc.document_number} submitted for review`,
        correlationId,
      });

      return updated;
    });
  }

  async delete(tenantId: string, documentId: string, userId: string, correlationId: string) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const doc = await trx
        .selectFrom('documents')
        .where('id', '=', documentId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!doc) throw new NotFoundError('Document');

      await trx.deleteFrom('documents').where('id', '=', documentId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'document',
        entityId: documentId,
        action: 'delete',
        userId,
        previousState: { title: doc.title, documentNumber: doc.document_number },
        description: `Document ${doc.document_number} deleted`,
        correlationId,
      });
    });
  }

  /**
   * Compare two document versions and return structured diff.
   * Supports markdown and plain text content formats.
   * Uses the `diff` npm package (BSD-3-Clause license).
   */
  async diffVersions(
    tenantId: string,
    documentId: string,
    fromVersion: number,
    toVersion: number,
  ) {
    const db = getDb();

    // Verify the document belongs to this tenant
    const doc = await db
      .selectFrom('documents')
      .where('id', '=', documentId)
      .where('tenant_id', '=', tenantId)
      .select(['id'])
      .executeTakeFirst();

    if (!doc) throw new NotFoundError('Document');

    // Fetch both versions
    const versions = await db
      .selectFrom('document_versions')
      .where('document_id', '=', documentId)
      .where('version_number', 'in', [fromVersion, toVersion])
      .selectAll()
      .execute();

    const fromVer = versions.find((v) => v.version_number === fromVersion);
    const toVer = versions.find((v) => v.version_number === toVersion);

    if (!fromVer) throw new NotFoundError(`Version ${fromVersion}`);
    if (!toVer) throw new NotFoundError(`Version ${toVersion}`);

    // Extract text content from JSONB content field
    const fromContent = this.extractTextContent(fromVer.content);
    const toContent = this.extractTextContent(toVer.content);

    // Compute structured diff
    const changes = Diff.diffLines(fromContent, toContent);

    // Build summary
    let added = 0;
    let removed = 0;
    for (const change of changes) {
      const lineCount = change.count || 0;
      if (change.added) added += lineCount;
      else if (change.removed) removed += lineCount;
    }

    // Build unified diff string for display
    const unifiedPatch = Diff.createPatch(
      `version-${fromVersion}-to-${toVersion}`,
      fromContent,
      toContent,
      `Version ${fromVersion}`,
      `Version ${toVersion}`,
    );

    return {
      documentId,
      fromVersion: {
        number: fromVer.version_number,
        label: fromVer.version_label,
        createdAt: fromVer.created_at,
        createdBy: fromVer.created_by,
        changeDescription: fromVer.change_description,
      },
      toVersion: {
        number: toVer.version_number,
        label: toVer.version_label,
        createdAt: toVer.created_at,
        createdBy: toVer.created_by,
        changeDescription: toVer.change_description,
      },
      summary: { added, removed, unchanged: changes.filter((c) => !c.added && !c.removed).length },
      changes: changes.map((c) => ({
        value: c.value,
        added: c.added || false,
        removed: c.removed || false,
        count: c.count || 0,
      })),
      unifiedPatch,
    };
  }

  /**
   * Get version history for a document.
   */
  async getVersionHistory(tenantId: string, documentId: string) {
    const db = getDb();

    const doc = await db
      .selectFrom('documents')
      .where('id', '=', documentId)
      .where('tenant_id', '=', tenantId)
      .select(['id'])
      .executeTakeFirst();

    if (!doc) throw new NotFoundError('Document');

    const versions = await db
      .selectFrom('document_versions')
      .where('document_id', '=', documentId)
      .orderBy('version_number', 'desc')
      .select([
        'id',
        'version_number',
        'version_label',
        'content_format',
        'file_path',
        'file_size',
        'change_description',
        'change_reason',
        'created_by',
        'created_at',
      ])
      .execute();

    return versions;
  }

  /**
   * Create a new version of a document (versioned content update).
   */
  async createVersion(
    tenantId: string,
    documentId: string,
    userId: string,
    input: {
      content: { format: string; body: string };
      changeDescription: string;
      changeReason?: string;
    },
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      // 1. Get current document state
      const doc = await trx
        .selectFrom('documents')
        .where('id', '=', documentId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!doc) throw new NotFoundError('Document');

      // 2. Optimistic concurrency check
      if (doc.version !== expectedVersion) {
        throw new ConcurrencyError(
          `Document was modified by another user. Expected version ${expectedVersion}, current is ${doc.version}.`,
        );
      }

      const newVersionNumber = doc.current_version + 1;

      // 3. Create new version record
      const version = await trx
        .insertInto('document_versions')
        .values({
          document_id: documentId,
          version_number: newVersionNumber,
          version_label: `V${newVersionNumber}.0`,
          content: { format: input.content.format, body: input.content.body },
          content_format: input.content.format,
          change_description: input.changeDescription,
          change_reason: input.changeReason || null,
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      // 4. Update document with new version reference
      const updated = await trx
        .updateTable('documents')
        .set({
          current_version_id: version?.id,
          current_version: newVersionNumber,
          version: expectedVersion + 1,
          updated_by: userId,
        })
        .where('id', '=', documentId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) {
        throw new ConcurrencyError('Concurrent modification detected during version creation.');
      }

      // 5. Audit log
      await auditService.log(trx, {
        tenantId,
        entityType: 'document',
        entityId: documentId,
        action: 'version_create',
        userId,
        previousState: { versionNumber: doc.current_version },
        currentState: { versionNumber: newVersionNumber },
        changedFields: ['current_version', 'current_version_id'],
        description: `Document ${doc.document_number} version ${newVersionNumber} created`,
        correlationId,
      });

      return { document: updated, version };
    });
  }

  /**
   * Extract plain text from a JSONB content field.
   */
  private extractTextContent(content: Record<string, unknown> | null | undefined): string {
    if (!content) return '';
    if (typeof content === 'string') return content;
    // Content is stored as { format, body }
    if (content.body && typeof content.body === 'string') return content.body;
    return JSON.stringify(content);
  }

  /**
   * Atomic document number generation using upsert pattern.
   * Fixes: P1-2.7 (race condition in MAX()+1 approach)
   */
  private async generateDocumentNumber(
    trx: Kysely<Database>,
    tenantId: string,
    categoryId: string,
  ): Promise<string> {
    // Get category prefix
    const category = await trx
      .selectFrom('document_categories')
      .where('id', '=', categoryId)
      .select(['code_prefix'])
      .executeTakeFirst();

    const prefix = category?.code_prefix || 'DOC';
    const sequenceKey = `DOC-${prefix}`;
    const year = new Date().getFullYear();

    // Atomic upsert — INSERT ... ON CONFLICT DO UPDATE
    const result = await trx
      .insertInto('number_sequences')
      .values({
        tenant_id: tenantId,
        sequence_key: sequenceKey,
        prefix,
        current_val: 1,
      })
      .onConflict((oc) => oc.columns(['tenant_id', 'sequence_key']).doUpdateSet({
        current_val: (eb) => eb('number_sequences.current_val', '+', 1),
      }))
      .returning('current_val')
      .executeTakeFirst();

    const seq = result?.current_val || 1;
    return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
  }
}

export const documentService = new DocumentService();
