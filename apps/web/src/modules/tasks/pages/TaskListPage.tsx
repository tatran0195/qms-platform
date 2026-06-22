// Task List Page — Kanban board and list view
// View mode + page persisted in URL via nuqs
// Icons: @qms/icons (lucide-react based)
import { useState } from 'react';
import {
  Title,
  Stack,
  Group,
  Button,
  SegmentedControl,
  Text,
} from '@mantine/core';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useQueryStates } from 'nuqs';
import { pageParser, statusFilterParser, taskViewParser } from '@/search-params/parsers';
import { useTasks } from '@/hooks/useTasks';
import { DataTable } from '@/components/shared/DataTable';
import { KanbanBoard } from '@/components/shared/KanbanBoard';
import { FilterBar, type FilterField } from '@/components/shared/FilterBar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CreateIcon, RefreshIcon, TasksIcon, KanbanIcon, ListTodoIcon } from '@qms/icons';

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'done', label: 'Done' },
];

export default function TaskListPage() {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();

  const [filters, setFilters] = useQueryStates({
    page: pageParser,
    status: statusFilterParser,
    view: taskViewParser,
  });

  const { data, isLoading, refetch } = useTasks({
    status: filters.status || undefined,
    page: filters.page,
    pageSize: 20,
  });

  const filterFields: FilterField[] = [
    { key: 'status', label: tc('labels.status'), type: 'select', options: STATUS_OPTIONS, placeholder: 'All statuses' },
  ];

  const tasks = (data as any)?.data?.items || [];
  const total = (data as any)?.data?.total || 0;

  const columns = [
    { key: 'title', label: tc('labels.title'), sortable: true, render: (row: any) => (
      <Text style={{ cursor: 'pointer' }} c="blue" onClick={() => navigate(`/tasks/${row.id}`)}>
        {row.title}
      </Text>
    )},
    { key: 'status', label: tc('labels.status'), render: (row: any) => <StatusBadge status={row.status} /> },
    { key: 'priority', label: tc('labels.priority') },
    { key: 'assigneeId', label: tc('labels.assignee') },
    { key: 'dueDate', label: tc('labels.dueDate') },
  ];

  const kanbanColumns = [
    { id: 'todo', title: t('detail.taskType') === 'Task Type' ? 'To Do' : 'To Do', cards: tasks.filter((t: any) => t.status === 'todo') },
    { id: 'in_progress', title: 'In Progress', cards: tasks.filter((t: any) => t.status === 'in_progress') },
    { id: 'blocked', title: 'Blocked', cards: tasks.filter((t: any) => t.status === 'blocked') },
    { id: 'done', title: 'Done', cards: tasks.filter((t: any) => t.status === 'done') },
  ];

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <TasksIcon size={28} />
            {t('list.title')}
          </Group>
        </Title>
        <Group gap="xs">
          <SegmentedControl
            value={filters.view}
            onChange={(value) => setFilters({ view: value as 'kanban' | 'list' })}
            data={[
              { label: <Group gap={4}><KanbanIcon size={14} />{t('list.kanbanView')}</Group>, value: 'kanban' },
              { label: <Group gap={4}><ListTodoIcon size={14} />{t('list.listView')}</Group>, value: 'list' },
            ]}
          />
          <Button variant="subtle" size="sm" onClick={() => refetch()} leftSection={<RefreshIcon size={16} />}>
            {tc('actions.refresh')}
          </Button>
          <Button leftSection={<CreateIcon size={16} />}>
            {t('list.newTask')}
          </Button>
        </Group>
      </Group>

      <FilterBar
        fields={filterFields}
        values={{ status: filters.status }}
        onChange={(updates) => setFilters({ ...updates, page: 1 })}
        onReset={() => setFilters({ page: 1, status: null })}
      />

      {isLoading ? (
        <Text c="dimmed" ta="center" py="xl">{tc('actions.loading')}</Text>
      ) : filters.view === 'kanban' ? (
        <KanbanBoard
          columns={kanbanColumns}
          onCardClick={(cardId) => navigate(`/tasks/${cardId}`)}
        />
      ) : (
        <DataTable
          columns={columns}
          data={tasks}
          total={total}
          page={filters.page}
          pageSize={20}
          onPageChange={(page) => setFilters({ page })}
        />
      )}
    </Stack>
  );
}
