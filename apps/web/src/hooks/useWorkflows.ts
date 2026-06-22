// Workflow hooks — React Query for workflow instances
// Error i18n: mutations use showMutationError for localized error display
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { workflowsApi } from '../api/workflows.js';
import { showMutationError, showMutationSuccess } from '../api/mutation-helpers.js';

export function useWorkflowInstances(filters?: { status?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['workflow-instances', filters],
    queryFn: () => workflowsApi.listInstances(filters),
  });
}

export function useWorkflowInstance(id: string) {
  return useQuery({
    queryKey: ['workflow-instances', id],
    queryFn: () => workflowsApi.getInstance(id),
    enabled: !!id,
  });
}

export function useTransitionWorkflow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, transition }: { id: string; transition: string }) =>
      workflowsApi.transition(id, transition),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['workflow-instances'] });
      queryClient.invalidateQueries({ queryKey: ['workflow-instances', variables.id] });
      showMutationSuccess('Workflow transitioned successfully');
    },
    onError: showMutationError,
  });
}
