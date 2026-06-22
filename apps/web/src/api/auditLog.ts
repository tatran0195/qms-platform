// Audit Log API — via Hono RPC client
import { client } from './client.js';

export const auditLogApi = {
  list: async (filters?: { entityType?: string; entityId?: string; action?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1['audit-log'].$get({ query: filters as any });
    return res.json();
  },
};
