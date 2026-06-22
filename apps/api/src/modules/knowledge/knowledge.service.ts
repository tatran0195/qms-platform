// Knowledge Base Service — articles with versioning, comments, audit
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, NotFoundError } from '../../shared/middleware/error.middleware.js';
import { v4 as uuidv4 } from 'uuid';

// ─── Articles ────────────────────────────────────────────────────────

export interface CreateArticleInput {
  categoryId?: string;
  title: string;
  summary?: string;
  content: Record<string, unknown>;
  tags?: string[];
}

export interface UpdateArticleInput {
  title?: string;
  summary?: string;
  status?: string;
  tags?: string[];
}

export class ArticleService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateArticleInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const slug = this.generateSlug(input.title);

      const article = await trx
        .insertInto('articles')
        .values({
          tenant_id: tenantId,
          category_id: input.categoryId || null,
          slug,
          title: input.title,
          summary: input.summary || null,
          status: 'draft',
          current_version: 0,
          author_id: userId,
          tags: input.tags || [],
          view_count: 0,
          helpful_count: 0,
          not_helpful_count: 0,
        })
        .returningAll()
        .executeTakeFirst();

      if (!article) throw new AppError('Failed to create article', 500);

      // Create initial version
      const version = await trx
        .insertInto('article_versions')
        .values({
          article_id: article.id,
          version_number: 0,
          content: input.content,
          change_summary: 'Initial draft',
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      // Update article with current version reference
      await trx
        .updateTable('articles')
        .set({ current_version_id: version?.id, current_version: 0 })
        .where('id', '=', article.id)
        .execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'article',
        entityId: article.id,
        action: 'create',
        userId,
        currentState: { slug, title: article.title, status: 'draft' },
        description: `Article "${article.title}" created`,
        correlationId,
      });

      return article;
    });
  }

  async findById(tenantId: string, articleId: string) {
    const db = getDb();
    const article = await db
      .selectFrom('articles')
      .where('id', '=', articleId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!article) throw new NotFoundError('Article');
    return article;
  }

  async findBySlug(tenantId: string, slug: string) {
    const db = getDb();
    const article = await db
      .selectFrom('articles')
      .where('slug', '=', slug)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!article) throw new NotFoundError('Article');
    return article;
  }

  async list(tenantId: string, filters: { categoryId?: string; status?: string; search?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('articles')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('articles')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.categoryId) {
      query = query.where('category_id', '=', filters.categoryId);
      countQuery = countQuery.where('category_id', '=', filters.categoryId);
    }
    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }
    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      query = query.where((eb) =>
        eb.or([
          eb('title', 'ilike', searchTerm),
          eb('summary', 'ilike', searchTerm),
        ])
      );
      countQuery = countQuery.where((eb) =>
        eb.or([
          eb('title', 'ilike', searchTerm),
          eb('summary', 'ilike', searchTerm),
        ])
      );
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async createVersion(
    tenantId: string,
    articleId: string,
    userId: string,
    content: Record<string, unknown>,
    changeSummary: string,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const article = await trx
        .selectFrom('articles')
        .where('id', '=', articleId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!article) throw new NotFoundError('Article');

      const newVersionNum = article.current_version + 1;

      const version = await trx
        .insertInto('article_versions')
        .values({
          article_id: articleId,
          version_number: newVersionNum,
          content,
          change_summary: changeSummary || null,
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      await trx
        .updateTable('articles')
        .set({
          current_version_id: version?.id,
          current_version: newVersionNum,
        })
        .where('id', '=', articleId)
        .execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'article',
        entityId: articleId,
        action: 'update',
        userId,
        currentState: { version: newVersionNum, changeSummary },
        description: `Article "${article.title}" version ${newVersionNum} created`,
        correlationId,
      });

      return version;
    });
  }

  async addComment(
    tenantId: string,
    articleId: string,
    userId: string,
    content: string,
    parentId: string | null,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const article = await trx
        .selectFrom('articles')
        .where('id', '=', articleId)
        .where('tenant_id', '=', tenantId)
        .select(['id', 'title'])
        .executeTakeFirst();
      if (!article) throw new NotFoundError('Article');

      const comment = await trx
        .insertInto('article_comments')
        .values({
          article_id: articleId,
          parent_id: parentId || null,
          content,
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'article',
        entityId: articleId,
        action: 'comment',
        userId,
        currentState: { commentId: comment?.id },
        description: `Comment added to article "${article.title}"`,
        correlationId,
      });

      return comment;
    });
  }

  async voteHelpful(tenantId: string, articleId: string, helpful: boolean) {
    const db = getDb();
    const field = helpful ? 'helpful_count' : 'not_helpful_count';

    await db
      .updateTable('articles')
      .set((eb) => ({
        [field]: eb(eb.ref(field), '+', 1),
      }))
      .where('id', '=', articleId)
      .where('tenant_id', '=', tenantId)
      .execute();
  }

  async publish(
    tenantId: string,
    articleId: string,
    userId: string,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const article = await trx
        .selectFrom('articles')
        .where('id', '=', articleId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!article) throw new NotFoundError('Article');

      await trx
        .updateTable('articles')
        .set({ status: 'published', reviewer_id: userId })
        .where('id', '=', articleId)
        .execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'article',
        entityId: articleId,
        action: 'publish',
        userId,
        previousState: { status: article.status },
        currentState: { status: 'published' },
        description: `Article "${article.title}" published`,
        correlationId,
      });
    });
  }

  async delete(tenantId: string, articleId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const article = await trx
        .selectFrom('articles')
        .where('id', '=', articleId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!article) throw new NotFoundError('Article');

      await trx.deleteFrom('articles').where('id', '=', articleId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'article',
        entityId: articleId,
        action: 'delete',
        userId,
        previousState: { title: article.title, slug: article.slug },
        description: `Article "${article.title}" deleted`,
        correlationId,
      });
    });
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 100);
  }
}

// ─── KB Categories ───────────────────────────────────────────────────

export class KbCategoryService {
  async list(tenantId: string) {
    const db = getDb();
    return db
      .selectFrom('kb_categories')
      .where('tenant_id', '=', tenantId)
      .orderBy('sort_order', 'asc')
      .selectAll()
      .execute();
  }

  async create(
    tenantId: string,
    userId: string,
    input: { name: string; description?: string; parentId?: string; sortOrder?: number },
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const category = await trx
        .insertInto('kb_categories')
        .values({
          tenant_id: tenantId,
          parent_id: input.parentId || null,
          name: input.name,
          description: input.description || null,
          sort_order: input.sortOrder || 0,
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'kb_category',
        entityId: category?.id || '',
        action: 'create',
        userId,
        currentState: { name: input.name },
        description: `KB category "${input.name}" created`,
        correlationId,
      });

      return category;
    });
  }
}

export const articleService = new ArticleService();
export const kbCategoryService = new KbCategoryService();
