// Mutation error helpers — consistent error handling across all React Query mutations
// Uses getLocalizedErrorMessage() for i18n-aware error display via Mantine notifications
import { notifications } from '@mantine/notifications';
import { getLocalizedErrorMessage } from './errors.js';

/**
 * Show a localized error notification for a failed mutation.
 * Works with useMutation's onError callback.
 *
 * Usage:
 *   useMutation({
 *     mutationFn: documentsApi.create,
 *     onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents'] }),
 *     onError: showMutationError,
 *   });
 */
export function showMutationError(error: unknown) {
  const message = getLocalizedErrorMessage(error);
  notifications.show({
    title: 'Error',
    message,
    color: 'red',
    autoClose: 5000,
  });
}

/**
 * Show a success notification after a mutation completes.
 *
 * Usage:
 *   useMutation({
 *     mutationFn: documentsApi.create,
 *     onSuccess: () => {
 *       queryClient.invalidateQueries({ queryKey: ['documents'] });
 *       showMutationSuccess('Document created successfully');
 *     },
 *   });
 */
export function showMutationSuccess(message: string) {
  notifications.show({
    title: 'Success',
    message,
    color: 'green',
    autoClose: 3000,
  });
}
