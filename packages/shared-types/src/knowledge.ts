// Knowledge Base Domain Types
import { z } from 'zod';

export const ArticleStatus = z.enum(['draft', 'in_review', 'published', 'archived']);

export const articleSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  categoryId: z.string().uuid().optional(),
  slug: z.string(),
  title: z.string().min(1).max(500),
  summary: z.string().optional(),
  status: ArticleStatus,
  currentVersionId: z.string().uuid().optional(),
  currentVersion: z.number().int().default(0),
  authorId: z.string().uuid().optional(),
  reviewerId: z.string().uuid().optional(),
  tags: z.array(z.string()).default([]),
  viewCount: z.number().int().default(0),
  helpfulCount: z.number().int().default(0),
  notHelpfulCount: z.number().int().default(0),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const kbCategorySchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  parentId: z.string().uuid().optional(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  sortOrder: z.number().int().default(0),
  icon: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Article = z.infer<typeof articleSchema>;
export type KbCategory = z.infer<typeof kbCategorySchema>;
