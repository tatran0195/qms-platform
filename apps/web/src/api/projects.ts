// Projects API — type-safe via Hono RPC client
import { client } from './client.js';

export const projectsApi = {
  list: async (filters?: { status?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.projects.$get({ query: filters as any });
    return res.json();
  },

  getById: async (id: string) => {
    const res = await client.api.v1.projects[':id'].$get({ param: { id } });
    return res.json();
  },

  create: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.projects.$post({ json: data as any });
    return res.json();
  },

  update: async (id: string, data: Record<string, unknown>, expectedVersion: number) => {
    const res = await client.api.v1.projects[':id'].$patch(
      { param: { id }, json: data as any },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  addMember: async (projectId: string, data: { userId: string; role: string; allocationPct?: number }) => {
    const res = await client.api.v1.projects[':id'].members.$post({
      param: { id: projectId },
      json: data,
    });
    return res.json();
  },

  delete: async (id: string) => {
    const res = await client.api.v1.projects[':id'].$delete({ param: { id } });
    return res.json();
  },
};
