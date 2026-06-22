// Training hooks — React Query for programs, records, competencies
// Error i18n: mutations use showMutationError for localized error display
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { trainingApi } from '../api/training.js';
import { showMutationError, showMutationSuccess } from '../api/mutation-helpers.js';

// ─── Training Programs ───────────────────────────────────────────────

export function useTrainingPrograms(filters?: { status?: string; category?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['training-programs', filters],
    queryFn: () => trainingApi.listPrograms(filters),
  });
}

export function useTrainingProgram(id: string) {
  return useQuery({
    queryKey: ['training-programs', id],
    queryFn: () => trainingApi.getProgram(id),
    enabled: !!id,
  });
}

export function useCreateTrainingProgram() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => trainingApi.createProgram(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-programs'] });
      showMutationSuccess('Training program created successfully');
    },
    onError: showMutationError,
  });
}

// ─── Training Records ────────────────────────────────────────────────

export function useTrainingRecords(filters?: { userId?: string; programId?: string; status?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['training-records', filters],
    queryFn: () => trainingApi.listRecords(filters),
  });
}

export function useCreateTrainingRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => trainingApi.createRecord(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-records'] });
      showMutationSuccess('Training record created successfully');
    },
    onError: showMutationError,
  });
}

export function useCompleteTrainingRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, score, passed }: { id: string; score: number; passed: boolean }) =>
      trainingApi.completeRecord(id, score, passed),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['training-records'] });
      showMutationSuccess('Training record completed');
    },
    onError: showMutationError,
  });
}

// ─── User Competencies ───────────────────────────────────────────────

export function useUserCompetencies(filters?: { userId?: string; competencyId?: string; status?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['user-competencies', filters],
    queryFn: () => trainingApi.listCompetencies(filters),
  });
}

export function useCreateUserCompetency() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => trainingApi.createCompetency(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-competencies'] });
      showMutationSuccess('Competency created successfully');
    },
    onError: showMutationError,
  });
}
