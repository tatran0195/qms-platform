// Documents API — type-safe via Hono RPC client
import { client } from './client.js';

export const documentsApi = {
  list: async (filters?: { status?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.documents.$get(
      { query: filters },
    );
    return res.json();
  },

  getById: async (id: string) => {
    const res = await client.api.v1.documents[':id'].$get({
      param: { id },
    });
    return res.json();
  },

  create: async (data: {
    categoryId: string;
    title: string;
    content: { format: string; body: string };
    tags?: string[];
    reviewerId?: string;
  }) => {
    const res = await client.api.v1.documents.$post({
      json: data,
    });
    return res.json();
  },

  update: async (
    id: string,
    data: Record<string, unknown>,
    expectedVersion: number,
  ) => {
    const res = await client.api.v1.documents[':id'].$patch(
      { param: { id }, json: data },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  submitForReview: async (id: string, expectedVersion: number) => {
    const res = await client.api.v1.documents[':id'].submit.$post(
      { param: { id } },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  delete: async (id: string) => {
    const res = await client.api.v1.documents[':id'].$delete({
      param: { id },
    });
    return res.json();
  },

  getVersionHistory: async (id: string) => {
    const res = await client.api.v1.documents[':id'].versions.$get({
      param: { id },
    });
    return res.json();
  },

  getVersionDiff: async (id: string, from: number, to: number) => {
    const res = await client.api.v1.documents[':id'].versions.diff.$get({
      param: { id },
      query: { from, to },
    });
    return res.json();
  },

  createVersion: async (
    id: string,
    data: {
      content: { format: string; body: string };
      changeDescription: string;
      changeReason?: string;
    },
    expectedVersion: number,
  ) => {
    const res = await client.api.v1.documents[':id'].versions.$post(
      { param: { id }, json: data },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },
};
