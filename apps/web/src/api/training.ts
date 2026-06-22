// Training API — programs, records, competencies via Hono RPC client
import { client } from './client.js';

export const trainingApi = {
  // ─── Programs ───────────────────────────────────────────────────
  listPrograms: async (filters?: { status?: string; category?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.training.programs.$get({ query: filters as any });
    return res.json();
  },

  getProgram: async (id: string) => {
    const res = await client.api.v1.training.programs[':id'].$get({ param: { id } });
    return res.json();
  },

  createProgram: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.training.programs.$post({ json: data as any });
    return res.json();
  },

  updateProgram: async (id: string, data: Record<string, unknown>, expectedVersion: number) => {
    const res = await client.api.v1.training.programs[':id'].$patch(
      { param: { id }, json: data as any },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  deleteProgram: async (id: string) => {
    const res = await client.api.v1.training.programs[':id'].$delete({ param: { id } });
    return res.json();
  },

  // ─── Records ────────────────────────────────────────────────────
  listRecords: async (filters?: { userId?: string; programId?: string; status?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.training.records.$get({ query: filters as any });
    return res.json();
  },

  createRecord: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.training.records.$post({ json: data as any });
    return res.json();
  },

  completeRecord: async (id: string, score: number, passed: boolean) => {
    const res = await client.api.v1.training.records[':id'].complete.$post({
      param: { id },
      json: { score, passed },
    });
    return res.json();
  },

  // ─── Competencies ───────────────────────────────────────────────
  listCompetencies: async (filters?: { userId?: string; competencyId?: string; status?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.training.competencies.$get({ query: filters as any });
    return res.json();
  },

  createCompetency: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.training.competencies.$post({ json: data as any });
    return res.json();
  },

  validateCompetency: async (id: string, level: number) => {
    const res = await client.api.v1.training.competencies[':id'].validate.$post({
      param: { id },
      json: { level },
    });
    return res.json();
  },
};
