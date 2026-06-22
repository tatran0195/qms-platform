// Document hooks — React Query for document CRUD
// Error i18n: mutations use showMutationError for localized error display
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from '../api/documents.js';
import { showMutationError, showMutationSuccess } from '../api/mutation-helpers.js';

export function useDocuments(filters?: { status?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['documents', filters],
    queryFn: () => documentsApi.list(filters),
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: ['documents', id],
    queryFn: () => documentsApi.getById(id),
    enabled: !!id,
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof documentsApi.create>[0]) => documentsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      showMutationSuccess('Document created successfully');
    },
    onError: showMutationError,
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, version }: { id: string; data: Record<string, unknown>; version: number }) =>
      documentsApi.update(id, data, version),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents', variables.id] });
      showMutationSuccess('Document updated successfully');
    },
    onError: showMutationError,
  });
}

export function useSubmitDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) =>
      documentsApi.submitForReview(id, version),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents', variables.id] });
      showMutationSuccess('Document submitted for review');
    },
    onError: showMutationError,
  });
}

export function useDocumentVersionHistory(id: string) {
  return useQuery({
    queryKey: ['documents', id, 'versions'],
    queryFn: () => documentsApi.getVersionHistory(id),
    enabled: !!id,
  });
}

export function useDocumentVersionDiff(id: string, from: number, to: number) {
  return useQuery({
    queryKey: ['documents', id, 'diff', from, to],
    queryFn: () => documentsApi.getVersionDiff(id, from, to),
    enabled: !!id && from > 0 && to > 0,
  });
}

export function useCreateDocumentVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, version }: {
      id: string;
      data: {
        content: { format: string; body: string };
        changeDescription: string;
        changeReason?: string;
      };
      version: number;
    }) => documentsApi.createVersion(id, data, version),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['documents', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['documents', variables.id, 'versions'] });
      showMutationSuccess('New version created');
    },
    onError: showMutationError,
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      showMutationSuccess('Document deleted successfully');
    },
    onError: showMutationError,
  });
}
