// Project List Page — filterable table of projects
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
import { useProjects } from '@/hooks/useProjects';
import { DataTable } from '@/components/shared/DataTable';
import { FilterBar, type FilterField } from '@/components/shared/FilterBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, RefreshIcon, ProjectsIcon } from '@qms/icons';

const STATUS_OPTIONS = [
  { value: 'planning', label: 'Planning' },
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'closed', label: 'Closed' },
];

export default function ProjectListPage() {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    status: statusFilterParser,
    search: searchParser,
  });

  const { data, isLoading, refetch } = useProjects({
    status: filters.status || undefined,
    page: filters.page,
    pageSize: 20,
  });

  const filterFields: FilterField[] = [
    { key: 'status', label: tc('labels.status'), type: 'select', options: STATUS_OPTIONS, placeholder: 'All statuses' },
    { key: 'search', label: tc('actions.search'), type: 'text', placeholder: 'Search projects...' },
  ];

  const projects = (data as any)?.data?.items || [];
  const total = (data as any)?.data?.total || 0;

  const columns = [
    { key: 'name', label: tc('labels.name'), sortable: true, render: (row: any) => (
      <Text style={{ cursor: 'pointer' }} c="blue" onClick={() => navigate(`/projects/${row.id}`)}>
        {row.name}
      </Text>
    )},
    { key: 'status', label: tc('labels.status'), render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'customer', label: tc('labels.customer') },
    { key: 'startDate', label: tc('labels.startDate') },
    { key: 'endDate', label: tc('labels.endDate') },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <ProjectsIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
        <Group gap="xs">
          <Button variant="subtle" size="sm" onClick={() => refetch()} leftSection={<RefreshIcon size={16} />}>
            {tc('actions.refresh')}
          </Button>
          <Button leftSection={<CreateIcon size={16} />}>
            {t('list.newProject')}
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
          data={projects}
          total={total}
          page={filters.page}
          pageSize={20}
          onPageChange={(page) => setFilters({ page })}
        />
      )}
    </Stack>
  );
}
