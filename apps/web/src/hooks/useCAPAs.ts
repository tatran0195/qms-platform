// Quality (CAPA/NCR) hooks — React Query
// Error i18n: mutations use showMutationError for localized error display
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { qualityApi } from '../api/quality.js';
import { showMutationError, showMutationSuccess } from '../api/mutation-helpers.js';

// ─── CAPA ────────────────────────────────────────────────────────────

export function useCAPAs(filters?: { status?: string; capaType?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['capas', filters],
    queryFn: () => qualityApi.listCAPAs(filters),
  });
}

export function useCAPA(id: string) {
  return useQuery({
    queryKey: ['capas', id],
    queryFn: () => qualityApi.getCAPA(id),
    enabled: !!id,
  });
}

export function useCreateCAPA() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => qualityApi.createCAPA(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['capas'] });
      showMutationSuccess('CAPA created successfully');
    },
    onError: showMutationError,
  });
}

export function useUpdateCAPA() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, version }: { id: string; data: Record<string, unknown>; version: number }) =>
      qualityApi.updateCAPA(id, data, version),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['capas'] });
      queryClient.invalidateQueries({ queryKey: ['capas', variables.id] });
      showMutationSuccess('CAPA updated successfully');
    },
    onError: showMutationError,
  });
}

export function useDeleteCAPA() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => qualityApi.deleteCAPA(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['capas'] });
      showMutationSuccess('CAPA deleted successfully');
    },
    onError: showMutationError,
  });
}

// ─── NCR ─────────────────────────────────────────────────────────────

export function useNCRs(filters?: { status?: string; ncrType?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['ncrs', filters],
    queryFn: () => qualityApi.listNCRs(filters),
  });
}

export function useNCR(id: string) {
  return useQuery({
    queryKey: ['ncrs', id],
    queryFn: () => qualityApi.getNCR(id),
    enabled: !!id,
  });
}

export function useCreateNCR() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => qualityApi.createNCR(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ncrs'] });
      showMutationSuccess('NCR created successfully');
    },
    onError: showMutationError,
  });
}

export function useUpdateNCR() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, version }: { id: string; data: Record<string, unknown>; version: number }) =>
      qualityApi.updateNCR(id, data, version),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['ncrs'] });
      queryClient.invalidateQueries({ queryKey: ['ncrs', variables.id] });
      showMutationSuccess('NCR updated successfully');
    },
    onError: showMutationError,
  });
}
