// File upload / download routes — multipart upload with tenant isolation
import { Hono } from 'hono';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';
import { storageService } from '../infrastructure/storage/storage.service.js';
import { getDb } from '../infrastructure/database/db.js';
import { auditService } from '../modules/audit/audit.service.js';
import { NotFoundError } from '../shared/middleware/error.middleware.js';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

export const fileRoutes = new Hono();

// All file routes require authentication (handled by parent middleware)
fileRoutes.use('*', rbacMiddleware({ resource: 'documents', action: 'read' }));

/**
 * Sanitize filename — strip path components and special characters
 * that could be used for path traversal or XSS.
 */
function sanitizeFilename(name: string): string {
  // Remove any path components
  const basename = path.basename(name);
  // Replace potentially dangerous characters
  return basename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').substring(0, 255);
}

// POST /api/v1/files/upload
fileRoutes.post('/upload', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.get('userId');
  const correlationId = ctx.get('correlationId');

  const body = await ctx.req.parseBody();
  const file = body['file'];

  if (!file || !(file instanceof File)) {
    return ctx.json(
      { success: false, error: { code: 'VALIDATION_001', message: 'Validation error. Please check your input.' } },
      400,
    );
  }

  // Read file content
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Sanitize the original filename
  const safeName = sanitizeFilename(file.name);

  // Upload via storage service (validates size, MIME type, path traversal)
  const uploaded = await storageService.upload(tenantId, {
    name: safeName,
    data: buffer,
    type: file.type,
    size: buffer.length,
  });

  // Optionally associate with a document — writes audit in transaction
  const documentId = typeof body['documentId'] === 'string' ? body['documentId'] : undefined;
  const description = typeof body['description'] === 'string' ? body['description'] : null;

  if (documentId) {
    const db = getDb();
    await db.transaction().execute(async (trx) => {
      await trx
        .insertInto('document_attachments')
        .values({
          id: uuidv4(),
          document_id: documentId,
          tenant_id: tenantId,
          original_name: safeName,
          stored_name: uploaded.storedName,
          file_path: uploaded.filePath,
          file_size: uploaded.fileSize,
          mime_type: uploaded.mimeType,
          hash: uploaded.hash,
          description,
          uploaded_by: userId,
        })
        .execute();

      // Audit inside the transaction — guarantees atomicity
      await auditService.log(trx, {
        tenantId,
        entityType: 'file',
        entityId: uploaded.id,
        action: 'upload',
        userId,
        currentState: {
          originalName: safeName,
          size: uploaded.fileSize,
          mimeType: uploaded.mimeType,
          documentId,
        },
        description: `File "${safeName}" uploaded (${(uploaded.fileSize / 1024).toFixed(1)}KB)`,
        correlationId,
      });
    });
  } else {
    // No document association — still audit, but outside transaction
    // (file is already written to disk; audit failure is non-critical)
    const db = getDb();
    await db.transaction().execute(async (trx) => {
      await auditService.log(trx, {
        tenantId,
        entityType: 'file',
        entityId: uploaded.id,
        action: 'upload',
        userId,
        currentState: {
          originalName: safeName,
          size: uploaded.fileSize,
          mimeType: uploaded.mimeType,
        },
        description: `File "${safeName}" uploaded (${(uploaded.fileSize / 1024).toFixed(1)}KB)`,
        correlationId,
      });
    });
  }

  return ctx.json({ success: true, data: { ...uploaded, originalName: safeName } }, 201);
});

// GET /api/v1/files/:id/download
fileRoutes.get('/:id/download', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const attachmentId = ctx.req.param('id');

  const db = getDb();
  const attachment = await db
    .selectFrom('document_attachments')
    .where('id', '=', attachmentId)
    .where('tenant_id', '=', tenantId)
    .selectAll()
    .executeTakeFirst();

  if (!attachment) throw new NotFoundError('File attachment');

  const fileBuffer = await storageService.read(tenantId, attachment.file_path);

  // Sanitize filename for Content-Disposition header
  const safeName = sanitizeFilename(attachment.original_name);

  return new Response(fileBuffer, {
    headers: {
      'Content-Type': attachment.mime_type,
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Content-Length': String(attachment.file_size),
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

// DELETE /api/v1/files/:id
fileRoutes.delete('/:id', rbacMiddleware({ resource: 'documents', action: 'delete' }), async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.get('userId');
  const correlationId = ctx.get('correlationId');
  const attachmentId = ctx.req.param('id');

  const db = getDb();

  await db.transaction().execute(async (trx) => {
    const attachment = await trx
      .selectFrom('document_attachments')
      .where('id', '=', attachmentId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!attachment) throw new NotFoundError('File attachment');

    // Delete from storage (best-effort — don't fail if file is already gone)
    try {
      await storageService.delete(tenantId, attachment.file_path);
    } catch {
      // File already deleted — not an error
    }

    // Delete DB record inside transaction
    await trx.deleteFrom('document_attachments').where('id', '=', attachmentId).execute();

    // Audit inside transaction
    await auditService.log(trx, {
      tenantId,
      entityType: 'file',
      entityId: attachmentId,
      action: 'delete',
      userId,
      previousState: { originalName: attachment.original_name },
      description: `File "${attachment.original_name}" deleted`,
      correlationId,
    });
  });

  return ctx.json({ success: true, data: { deleted: true } });
});
