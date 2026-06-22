// Document List Page — searchable, filterable table of documents
// Filter + page state persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
import {
  Title,
  Stack,
  Group,
  Button,
  Text,
} from '@mantine/core';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useQueryStates } from 'nuqs';
import { pageParser, statusFilterParser, searchParser } from '@/search-params/parsers';
import { useDocuments } from '@/hooks/useDocuments';
import { DataTable } from '@/components/shared/DataTable';
import { FilterBar, type FilterField } from '@/components/shared/FilterBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, RefreshIcon, DocumentsIcon } from '@qms/icons';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'In Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'archived', label: 'Archived' },
];

export default function DocumentListPage() {
  const { t } = useTranslation('documents');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    status: statusFilterParser,
    search: searchParser,
  });

  const { data, isLoading, refetch } = useDocuments({
    status: filters.status || undefined,
    page: filters.page,
    pageSize: 20,
  });

  const filterFields: FilterField[] = [
    { key: 'status', label: tc('labels.status'), type: 'select', options: STATUS_OPTIONS, placeholder: 'All statuses' },
    { key: 'search', label: tc('actions.search'), type: 'text', placeholder: 'Search documents...' },
  ];

  const documents = (data as any)?.data?.items || [];
  const total = (data as any)?.data?.total || 0;

  const columns = [
    { key: 'number', label: tc('labels.number'), sortable: true },
    { key: 'title', label: tc('labels.title'), sortable: true, render: (row: any) => (
      <Text
        style={{ cursor: 'pointer' }}
        c="blue"
        onClick={() => navigate(`/documents/${row.id}`)}
      >
        {row.title}
      </Text>
    )},
    { key: 'status', label: tc('labels.status'), render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'version', label: tc('labels.version') },
    { key: 'category', label: tc('labels.category') },
    { key: 'updatedAt', label: tc('labels.updated'), sortable: true },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <DocumentsIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
        <Group gap="xs">
          <Button variant="subtle" size="sm" onClick={() => refetch()} leftSection={<RefreshIcon size={16} />}>
            {tc('actions.refresh')}
          </Button>
          <Button onClick={() => navigate('/documents/new')} leftSection={<CreateIcon size={16} />}>
            {t('list.newDocument')}
          </Button>
        </Group>
      </Group>

      <FilterBar
        fields={filterFields}
        values={{ status: filters.status, search: filters.search }}
        onChange={(updates) => setFilters({ ...updates, page: 1 })}
        onReset={() => setFilters({ page: 1, status: null, search: null })}
      />

      {isLoading ? (
        <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
      ) : (
        <DataTable
          columns={columns}
          data={documents}
          total={total}
          page={filters.page}
          pageSize={20}
          onPageChange={(page) => setFilters({ page })}
          emptyMessage={t('list.noDocuments')}
        />
      )}
    </Stack>
  );
}
