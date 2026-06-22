// Workflows API — definitions and instances via Hono RPC client
import { client } from './client.js';

export const workflowsApi = {
  // ─── Definitions ────────────────────────────────────────────────
  listDefinitions: async (filters?: { entityType?: string; isActive?: boolean; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.workflows.definitions.$get({ query: filters as any });
    return res.json();
  },

  getDefinition: async (id: string) => {
    const res = await client.api.v1.workflows.definitions[':id'].$get({ param: { id } });
    return res.json();
  },

  createDefinition: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.workflows.definitions.$post({ json: data as any });
    return res.json();
  },

  deactivateDefinition: async (id: string) => {
    const res = await client.api.v1.workflows.definitions[':id'].deactivate.$post({ param: { id } });
    return res.json();
  },

  // ─── Instances ──────────────────────────────────────────────────
  startInstance: async (data: { definitionId: string; entityType: string; entityId: string; contextData?: Record<string, unknown> }) => {
    const res = await client.api.v1.workflows.instances.start.$post({ json: data as any });
    return res.json();
  },

  getInstance: async (id: string) => {
    const res = await client.api.v1.workflows.instances[':id'].$get({ param: { id } });
    return res.json();
  },

  transitionInstance: async (id: string, transitionName: string, comments?: string) => {
    const res = await client.api.v1.workflows.instances[':id'].transition.$post({
      param: { id },
      json: { transitionName, comments },
    });
    return res.json();
  },

  cancelInstance: async (id: string, reason: string) => {
    const res = await client.api.v1.workflows.instances[':id'].cancel.$post({
      param: { id },
      json: { reason },
    });
    return res.json();
  },

  getInstanceTransitions: async (id: string) => {
    const res = await client.api.v1.workflows.instances[':id'].transitions.$get({ param: { id } });
    return res.json();
  },
};
