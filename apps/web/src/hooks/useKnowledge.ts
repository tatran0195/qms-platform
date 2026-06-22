// Knowledge Base hooks — React Query for articles and categories
// Error i18n: mutations use showMutationError for localized error display
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { knowledgeApi } from '../api/knowledge.js';
import { showMutationError, showMutationSuccess } from '../api/mutation-helpers.js';

export function useArticles(filters?: { categoryId?: string; status?: string; search?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['articles', filters],
    queryFn: () => knowledgeApi.listArticles(filters),
  });
}

export function useArticle(id: string) {
  return useQuery({
    queryKey: ['articles', id],
    queryFn: () => knowledgeApi.getArticle(id),
    enabled: !!id,
  });
}

export function useCreateArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Record<string, unknown>) => knowledgeApi.createArticle(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      showMutationSuccess('Article created successfully');
    },
    onError: showMutationError,
  });
}

export function usePublishArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => knowledgeApi.publishArticle(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['articles', id] });
      showMutationSuccess('Article published successfully');
    },
    onError: showMutationError,
  });
}

export function useKbCategories() {
  return useQuery({
    queryKey: ['kb-categories'],
    queryFn: () => knowledgeApi.listCategories(),
  });
}
