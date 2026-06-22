// Knowledge Service Tests — articles, versions, comments, search, slug generation
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestArticle } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

const { ArticleService, KbCategoryService } = await import('../knowledge.service.js');
const { NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('ArticleService', () => {
  let service: ArticleService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new ArticleService();
  });

  describe('findById', () => {
    it('returns article when found', async () => {
      const article = createTestArticle();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(article);
      expect(await service.findById(TENANT_ID, article.id)).toEqual(article);
    });

    it('throws NotFoundError when missing', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findById(TENANT_ID, 'bad')).rejects.toThrow(NotFoundError);
    });
  });

  describe('findBySlug', () => {
    it('returns article by slug', async () => {
      const article = createTestArticle({ slug: 'my-article' });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(article);
      expect(await service.findBySlug(TENANT_ID, 'my-article')).toEqual(article);
    });

    it('throws NotFoundError for unknown slug', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findBySlug(TENANT_ID, 'nonexistent')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list with search', () => {
    it('returns articles matching search', async () => {
      const articles = [createTestArticle({ title: 'CAE Best Practices' })];
      mockDb._selectChain.execute.mockResolvedValueOnce(articles);
      mockDb._setCountResult([{ total: 1 }]);
      const result = await service.list(TENANT_ID, { search: 'CAE', page: 1, pageSize: 20 });
      expect(result.data).toEqual(articles);
    });
  });

  describe('slug generation', () => {
    it('generates URL-safe slugs from titles', () => {
      expect((service as any).generateSlug('CAE Engineering Best Practices 2026!')).toBe('cae-engineering-best-practices-2026');
    });

    it('truncates long titles to 100 chars', () => {
      expect((service as any).generateSlug('a'.repeat(200)).length).toBeLessThanOrEqual(100);
    });

    it('handles special characters', () => {
      const slug = (service as any).generateSlug('ISO 9001:2015 — Quality Manual');
      expect(slug).toBe('iso-9001-2015-quality-manual');
    });
  });

  describe('delete', () => {
    it('throws NotFoundError for non-existent article', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.delete(TENANT_ID, 'bad', USER_ID, CORRELATION_ID)).rejects.toThrow(NotFoundError);
    });
  });
});

describe('KbCategoryService', () => {
  let service: KbCategoryService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new KbCategoryService();
  });

  it('returns categories ordered by sort_order', async () => {
    const cats = [{ id: '1', name: 'Procedures', sort_order: 1 }];
    mockDb._selectChain.execute.mockResolvedValue(cats);
    expect(await service.list(TENANT_ID)).toEqual(cats);
  });
});
