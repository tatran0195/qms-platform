// Knowledge Base API — articles and categories via Hono RPC client
import { client } from './client.js';

export const knowledgeApi = {
  // ─── Categories ─────────────────────────────────────────────────
  listCategories: async () => {
    const res = await client.api.v1.kb.categories.$get();
    return res.json();
  },

  createCategory: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.kb.categories.$post({ json: data as any });
    return res.json();
  },

  // ─── Articles ───────────────────────────────────────────────────
  listArticles: async (filters?: { categoryId?: string; status?: string; search?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.kb.articles.$get({ query: filters as any });
    return res.json();
  },

  getArticle: async (id: string) => {
    const res = await client.api.v1.kb.articles[':id'].$get({ param: { id } });
    return res.json();
  },

  createArticle: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.kb.articles.$post({ json: data as any });
    return res.json();
  },

  createArticleVersion: async (id: string, content: Record<string, unknown>, changeSummary?: string) => {
    const res = await client.api.v1.kb.articles[':id'].versions.$post({
      param: { id },
      json: { content, changeSummary },
    });
    return res.json();
  },

  publishArticle: async (id: string) => {
    const res = await client.api.v1.kb.articles[':id'].publish.$post({ param: { id } });
    return res.json();
  },

  addArticleComment: async (id: string, content: string, parentId?: string) => {
    const res = await client.api.v1.kb.articles[':id'].comments.$post({
      param: { id },
      json: { content, parentId },
    });
    return res.json();
  },

  voteArticle: async (id: string, helpful: boolean) => {
    const res = await client.api.v1.kb.articles[':id'].vote.$post({
      param: { id },
      json: { helpful },
    });
    return res.json();
  },

  deleteArticle: async (id: string) => {
    const res = await client.api.v1.kb.articles[':id'].$delete({ param: { id } });
    return res.json();
  },
};
