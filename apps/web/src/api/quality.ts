// Quality API — CAPA and NCR via Hono RPC client
import { client } from './client.js';

export const qualityApi = {
  // ─── CAPA ────────────────────────────────────────────────────────
  listCAPAs: async (filters?: { status?: string; capaType?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.quality.capas.$get({ query: filters as any });
    return res.json();
  },

  getCAPA: async (id: string) => {
    const res = await client.api.v1.quality.capas[':id'].$get({ param: { id } });
    return res.json();
  },

  createCAPA: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.quality.capas.$post({ json: data as any });
    return res.json();
  },

  updateCAPA: async (id: string, data: Record<string, unknown>, expectedVersion: number) => {
    const res = await client.api.v1.quality.capas[':id'].$patch(
      { param: { id }, json: data as any },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  addCAPAAction: async (capaId: string, data: Record<string, unknown>) => {
    const res = await client.api.v1.quality.capas[':id'].actions.$post({
      param: { id: capaId },
      json: data as any,
    });
    return res.json();
  },

  deleteCAPA: async (id: string) => {
    const res = await client.api.v1.quality.capas[':id'].$delete({ param: { id } });
    return res.json();
  },

  // ─── NCR ────────────────────────────────────────────────────────
  listNCRs: async (filters?: { status?: string; ncrType?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.quality.ncrs.$get({ query: filters as any });
    return res.json();
  },

  getNCR: async (id: string) => {
    const res = await client.api.v1.quality.ncrs[':id'].$get({ param: { id } });
    return res.json();
  },

  createNCR: async (data: Record<string, unknown>) => {
    const res = await client.api.v1.quality.ncrs.$post({ json: data as any });
    return res.json();
  },

  updateNCR: async (id: string, data: Record<string, unknown>, expectedVersion: number) => {
    const res = await client.api.v1.quality.ncrs[':id'].$patch(
      { param: { id }, json: data as any },
      { headers: { 'If-Match': String(expectedVersion) } },
    );
    return res.json();
  },

  deleteNCR: async (id: string) => {
    const res = await client.api.v1.quality.ncrs[':id'].$delete({ param: { id } });
    return res.json();
  },
};
