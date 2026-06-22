// Tasks API — type-safe via Hono RPC client
import { client } from './client.js';

export const tasksApi = {
  list: async (filters?: { projectId?: string; status?: string; assigneeId?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.tasks.$get({ query: filters as any });
    return res.json();
  },

  getById: async (id: string) => {
    const res = await client.api.v1.tasks[':id'].$get({ param: { id } });
    return res.json();
  },

  create: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.tasks.$post({ json: data as any });
    return res.json();
  },

  update: async (id: string, data: Record<string, unknown>, expectedVersion: number) => {
    const res = await client.api.v1.tasks[':id'].$patch(
      { param: { id }, json: data as any },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  addComment: async (taskId: string, content: string, commentType?: string) => {
    const res = await client.api.v1.tasks[':id'].comments.$post({
      param: { id: taskId },
      json: { content, commentType },
    });
    return res.json();
  },

  logTime: async (taskId: string, workDate: string, hours: number, description?: string) => {
    const res = await client.api.v1.tasks[':id'].time.$post({
      param: { id: taskId },
      json: { workDate, hours, description },
    });
    return res.json();
  },

  delete: async (id: string) => {
    const res = await client.api.v1.tasks[':id'].$delete({ param: { id } });
    return res.json();
  },
};
