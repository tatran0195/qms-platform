// Training List Page — programs, records, competencies
// Active tab persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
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
import { pageParser, trainingTabParser } from '@/search-params/parsers';
import { useTrainingPrograms, useTrainingRecords, useUserCompetencies } from '@/hooks/useTraining';
import { DataTable } from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, RefreshIcon, TrainingIcon, AwardIcon, RecordIcon, BadgeCheckIcon } from '@qms/icons';

export default function TrainingListPage() {
  const { t } = useTranslation('training');
  const { t: tc } = useTranslation('common');

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    tab: trainingTabParser,
  });

  const activeTab = filters.tab || 'programs';

  const { data: programsData, isLoading: programsLoading, refetch } = useTrainingPrograms({
    page: filters.page,
    pageSize: 20,
  });

  const { data: recordsData, isLoading: recordsLoading } = useTrainingRecords({
    page: filters.page,
    pageSize: 20,
  });

  const { data: competenciesData, isLoading: competenciesLoading } = useUserCompetencies({
    page: filters.page,
    pageSize: 20,
  });

  const programs = (programsData as any)?.data?.items || [];
  const programsTotal = (programsData as any)?.data?.total || 0;
  const records = (recordsData as any)?.data?.items || [];
  const recordsTotal = (recordsData as any)?.data?.total || 0;
  const competencies = (competenciesData as any)?.data?.items || [];
  const competenciesTotal = (competenciesData as any)?.data?.total || 0;

  const programColumns = [
    { key: 'code', label: t('labels.code'), sortable: true },
    { key: 'name', label: t('labels.name'), sortable: true },
    { key: 'mandatory', label: t('labels.mandatory'), render: (row: any) => (
      <StatusBadge status={row.mandatory ? 'approved' : 'draft'} size="xs" />
    )},
    { key: 'hours', label: t('labels.hours') },
    { key: 'recurrence', label: t('labels.recurrence') },
  ];

  const recordColumns = [
    { key: 'user', label: t('labels.user') },
    { key: 'program', label: t('labels.program') },
    { key: 'score', label: t('labels.score') },
    { key: 'passed', label: t('labels.passed'), render: (row: any) => (
      <StatusBadge status={row.passed ? 'approved' : 'failed'} size="xs" />
    )},
    { key: 'completed', label: t('labels.completed') },
  ];

  const competencyColumns = [
    { key: 'competency', label: t('labels.competency') },
    { key: 'level', label: t('labels.level') },
    { key: 'validatedBy', label: t('labels.validatedBy') },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <TrainingIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
        <Group gap="xs">
          <Button variant="subtle" size="sm" onClick={() => refetch()} leftSection={<RefreshIcon size={16} />}>
            {tc('actions.refresh')}
          </Button>
          <Button leftSection={<CreateIcon size={16} />}>
            {t('list.newProgram')}
          </Button>
        </Group>
      </Group>

      <Tabs value={activeTab} onChange={(tab) => setFilters({ tab: tab as 'programs' | 'records' | 'competencies', page: 1 })}>
        <Tabs.List>
          <Tabs.Tab value="programs">
            <Group gap={4}><AwardIcon size={14} />{t('list.programsTab')}</Group>
          </Tabs.Tab>
          <Tabs.Tab value="records">
            <Group gap={4}><RecordIcon size={14} />{t('list.recordsTab')}</Group>
          </Tabs.Tab>
          <Tabs.Tab value="competencies">
            <Group gap={4}><BadgeCheckIcon size={14} />{t('list.competenciesTab')}</Group>
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="programs" pt="md">
          {programsLoading ? (
            <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
          ) : (
            <DataTable
              columns={programColumns}
              data={programs}
              total={programsTotal}
              page={filters.page}
              pageSize={20}
              onPageChange={(page) => setFilters({ page })}
            />
          )}
        </Tabs.Panel>

        <Tabs.Panel value="records" pt="md">
          {recordsLoading ? (
            <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
          ) : (
            <DataTable
              columns={recordColumns}
              data={records}
              total={recordsTotal}
              page={filters.page}
              pageSize={20}
              onPageChange={(page) => setFilters({ page })}
            />
          )}
        </Tabs.Panel>

        <Tabs.Panel value="competencies" pt="md">
          {competenciesLoading ? (
            <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
          ) : (
            <DataTable
              columns={competencyColumns}
              data={competencies}
              total={competenciesTotal}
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
