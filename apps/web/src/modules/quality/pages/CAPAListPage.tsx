// CAPA List Page — filterable table of CAPAs and NCRs
// Tab + filters + page persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
import { useState, useEffect } from 'react';
import {
  Title,
  Stack,
  Group,
  Button,
  Tabs,
  Text,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useQueryStates } from 'nuqs';
import { pageParser, statusFilterParser, qualityTabParser } from '@/search-params/parsers';
import { useCAPAs, useNCRs } from '@/hooks/useCAPAs';
import { DataTable } from '@/components/shared/DataTable';
import { FilterBar, type FilterField } from '@/components/shared/FilterBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, RefreshIcon, QualityIcon, BugIcon } from '@qms/icons';

const CAPA_STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'investigating', label: 'Investigating' },
  { value: 'action_planned', label: 'Action Planned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'pending_verification', label: 'Pending Verification' },
  { value: 'effectiveness_check', label: 'Effectiveness Check' },
  { value: 'closed', label: 'Closed' },
];

export default function CAPAListPage() {
  const { t } = useTranslation('quality');
  const { t: tc } = useTranslation('common');

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    status: statusFilterParser,
    tab: qualityTabParser,
  });

  const activeTab = filters.tab || 'capas';

  const { data: capaData, isLoading: capaLoading, refetch: refetchCapas } = useCAPAs({
    status: activeTab === 'capas' ? filters.status || undefined : undefined,
    page: filters.page,
    pageSize: 20,
  });

  const { data: ncrData, isLoading: ncrLoading, refetch: refetchNcrs } = useNCRs({
    status: activeTab === 'ncrs' ? filters.status || undefined : undefined,
    page: filters.page,
    pageSize: 20,
  });

  const filterFields: FilterField[] = [
    { key: 'status', label: tc('labels.status'), type: 'select', options: CAPA_STATUS_OPTIONS, placeholder: 'All statuses' },
  ];

  const capas = (capaData as any)?.data?.items || [];
  const capaTotal = (capaData as any)?.data?.total || 0;
  const ncrs = (ncrData as any)?.data?.items || [];
  const ncrTotal = (ncrData as any)?.data?.total || 0;

  const capaColumns = [
    { key: 'number', label: tc('labels.number'), sortable: true },
    { key: 'title', label: tc('labels.title'), sortable: true },
    { key: 'status', label: tc('labels.status'), render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'capaType', label: tc('labels.type'), render: (row: any) => (
      <Text size="sm">{row.capaType === 'corrective' ? t('capaTypes.corrective') : t('capaTypes.preventive')}</Text>
    )},
    { key: 'severity', label: tc('labels.severity') },
    { key: 'targetDate', label: tc('labels.targetDate') },
  ];

  const ncrColumns = [
    { key: 'number', label: tc('labels.number'), sortable: true },
    { key: 'title', label: tc('labels.title'), sortable: true },
    { key: 'status', label: tc('labels.status'), render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'ncrType', label: tc('labels.type') },
    { key: 'severity', label: tc('labels.severity') },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <QualityIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
        <Group gap="xs">
          <Button variant="subtle" size="sm" onClick={() => { refetchCapas(); refetchNcrs(); }} leftSection={<RefreshIcon size={16} />}>
            {tc('actions.refresh')}
          </Button>
          <Button leftSection={<CreateIcon size={16} />}>
            {t('list.newCAPA')}
          </Button>
        </Group>
      </Group>

      <Tabs value={activeTab} onChange={(tab) => setFilters({ tab: tab as 'capas' | 'ncrs', page: 1, status: null })}>
        <Tabs.List>
          <Tabs.Tab value="capas">{t('list.capasTab')}</Tabs.Tab>
          <Tabs.Tab value="ncrs">{t('list.ncrsTab')}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="capas" pt="md">
          <FilterBar
            fields={filterFields}
            values={{ status: filters.status }}
            onChange={(updates) => setFilters({ ...updates, page: 1 })}
            onReset={() => setFilters({ page: 1, status: null })}
          />
          {capaLoading ? (
            <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
          ) : (
            <DataTable
              columns={capaColumns}
              data={capas}
              total={capaTotal}
              page={filters.page}
              pageSize={20}
              onPageChange={(page) => setFilters({ page })}
            />
          )}
        </Tabs.Panel>

        <Tabs.Panel value="ncrs" pt="md">
          <FilterBar
            fields={filterFields}
            values={{ status: filters.status }}
            onChange={(updates) => setFilters({ ...updates, page: 1 })}
            onReset={() => setFilters({ page: 1, status: null })}
          />
          {ncrLoading ? (
            <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
          ) : (
            <DataTable
              columns={ncrColumns}
              data={ncrs}
              total={ncrTotal}
              page={filters.page}
              pageSize={20}
              onPageChange={(page) => setFilters({ page })}
            />
          )}
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
