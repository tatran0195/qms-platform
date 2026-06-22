// QueryState — handles React Query loading/error/empty states consistently
// Usage: <QueryState query={query} emptyTitle="No documents">{data => <MyList data={data} />}</QueryState>
import { type UseQueryResult } from '@tanstack/react-query';
import { Center, Loader, Stack, Text, Button, Group } from '@mantine/core';
import { AlertIcon, RefreshIcon } from '@qms/icons';
import { useTranslation } from 'react-i18next';
import { EmptyState } from './EmptyState.js';
import type { LucideIcon } from '@qms/icons';
import { DocumentsIcon } from '@qms/icons';

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: LucideIcon;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export function QueryState<T>({
  query,
  children,
  emptyTitle,
  emptyDescription,
  emptyIcon = DocumentsIcon,
  emptyActionLabel,
  onEmptyAction,
}: QueryStateProps<T>) {
  const { t } = useTranslation('common');

  if (query.isLoading) {
    return (
      <Center py="xl">
        <Stack align="center" gap="sm">
          <Loader size="sm" />
          <Text size="sm" c="dimmed">{t('actions.loading')}</Text>
        </Stack>
      </Center>
    );
  }

  if (query.isError) {
    return (
      <Center py="xl">
        <Stack align="center" gap="md">
          <AlertIcon size={32} color="var(--mantine-color-red-6)" />
          <Text size="sm" c="dimmed" ta="center">
            {t('messages.operationFailed')}
          </Text>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => query.refetch()}
            leftSection={<RefreshIcon size={14} />}
          >
            {t('actions.retry')}
          </Button>
        </Stack>
      </Center>
    );
  }

  const data = query.data as any;
  const items = data?.data?.items || data?.data || [];
  const isEmpty = Array.isArray(items) && items.length === 0;

  if (isEmpty) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle || t('pagination.noData')}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return <>{children(query.data as T)}</>;
}
