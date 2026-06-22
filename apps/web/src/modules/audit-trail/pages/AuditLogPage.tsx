// Audit Log Page — filterable, paginated audit trail
// Filters + page persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
import {
  Title,
  Stack,
  Group,
  Text,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useQueryStates } from 'nuqs';
import { pageParser, statusFilterParser, searchParser } from '@/search-params/parsers';
import { useAuditLog } from '@/hooks/useAuditLog';
import { DataTable } from '@/components/shared/DataTable';
import { FilterBar, type FilterField } from '@/components/shared/FilterBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { AuditIcon, RefreshIcon } from '@qms/icons';

const ACTION_OPTIONS = [
  { value: 'create', label: 'Create' },
  { value: 'update', label: 'Update' },
  { value: 'delete', label: 'Delete' },
  { value: 'approve', label: 'Approve' },
  { value: 'reject', label: 'Reject' },
  { value: 'transition', label: 'Transition' },
];

const ENTITY_OPTIONS = [
  { value: 'document', label: 'Document' },
  { value: 'project', label: 'Project' },
  { value: 'task', label: 'Task' },
  { value: 'capa', label: 'CAPA' },
  { value: 'non_conformance', label: 'NCR' },
  { value: 'training_program', label: 'Training Program' },
  { value: 'workflow_instance', label: 'Workflow' },
  { value: 'user', label: 'User' },
];

export default function AuditLogPage() {
  const { t } = useTranslation('audit');
  const { t: tc } = useTranslation('common');

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    action: statusFilterParser,
    entityType: searchParser,
  });

  const { data, isLoading } = useAuditLog({
    action: filters.action || undefined,
    entityType: filters.entityType || undefined,
    page: filters.page,
    pageSize: 20,
  });

  const filterFields: FilterField[] = [
    { key: 'action', label: t('labels.action'), type: 'select', options: ACTION_OPTIONS, placeholder: 'All actions' },
    { key: 'entityType', label: t('labels.entity'), type: 'select', options: ENTITY_OPTIONS, placeholder: 'All entities' },
  ];

  const entries = (data as any)?.data?.items || [];
  const total = (data as any)?.data?.total || 0;

  const columns = [
    { key: 'createdAt', label: t('labels.time'), sortable: true, render: (row: any) => (
      <Text size="sm">{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</Text>
    )},
    { key: 'action', label: t('labels.action'), render: (row: any) => <StatusBadge status={row.action} size="xs" /> },
    { key: 'entityType', label: t('labels.entity'), render: (row: any) => (
      <Text size="sm">{t(`entityTypes.${row.entityType}`, row.entityType)}</Text>
    )},
    { key: 'description', label: t('labels.description') },
    { key: 'userName', label: t('labels.user') },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <AuditIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
      </Group>

      <FilterBar
        fields={filterFields}
        values={{ action: filters.action, entityType: filters.entityType }}
        onChange={(updates) => setFilters({ ...updates, page: 1 })}
        onReset={() => setFilters({ page: 1, action: null, entityType: null })}
      />

      {isLoading ? (
        <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
      ) : (
        <DataTable
          columns={columns}
          data={entries}
          total={total}
          page={filters.page}
          pageSize={20}
          onPageChange={(page) => setFilters({ page })}
          emptyMessage={t('list.noEntries')}
        />
      )}
    </Stack>
  );
}
