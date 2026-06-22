// Task Detail Page — description, status, assignee, comments, time entries
// Icons: @qms/icons (lucide-react based)
import { useParams, useNavigate } from 'react-router';
import {
  Title,
  Text,
  Stack,
  Group,
  Button,
  Paper,
  SimpleGrid,
  Loader,
  Center,
  ActionIcon,
  Badge,
  Textarea,
  Divider,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useTask } from '@/hooks/useTasks';
import { StatusBadge } from '@/components/shared/StatusBadge';
import {
  BackIcon,
  EditIcon,
  DeleteIcon,
  TasksIcon,
  ClockIcon,
  UserIcon,
  PriorityIcon,
  DueDateIcon,
  CommentIcon,
  TimeIcon,
} from '@qms/icons';

export default function TaskDetailPage() {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useTask(id!);
  const task = (data as any)?.data?.task || (data as any)?.data;

  if (isLoading) {
    return <Center><Loader /></Center>;
  }

  if (!task) {
    return (
      <Stack align="center" py="xl">
        <TasksIcon size={48} />
        <Text c="dimmed">{t('detail.notFound')}</Text>
        <Button variant="subtle" onClick={() => navigate('/tasks')} leftSection={<BackIcon size={16} />}>
          {tc('actions.back')}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="sm">
          <Button variant="subtle" onClick={() => navigate('/tasks')} leftSection={<BackIcon size={16} />}>
            {tc('actions.back')}
          </Button>
          <Title order={2}>{task.title}</Title>
          <StatusBadge status={task.status} />
        </Group>
        <Group gap="xs">
          <ActionIcon variant="subtle" size="lg">
            <EditIcon size={18} />
          </ActionIcon>
          <ActionIcon variant="subtle" color="red" size="lg">
            <DeleteIcon size={18} />
          </ActionIcon>
        </Group>
      </Group>

      <SimpleGrid cols={{ base: 1, md: 3 }}>
        <Paper p="md" withBorder style={{ gridColumn: 'span 2' }}>
          <Title order={4} mb="md">{t('detail.description')}</Title>
          <Text c="dimmed">
            {task.description || t('detail.noDescription')}
          </Text>

          <Divider my="md" />

          <Title order={5} mb="sm">{t('detail.activity')}</Title>
          <Text size="sm" c="dimmed">{t('detail.commentsPlaceholder')}</Text>

          <Divider my="md" />

          <Textarea
            placeholder={t('detail.addComment')}
            rows={2}
          />
        </Paper>

        <Stack gap="md">
          <Paper p="md" withBorder>
            <Title order={5} mb="md">{t('detail.details')}</Title>
            <Stack gap="sm">
              <Group justify="space-between">
                <Group gap={4}><PriorityIcon size={14} /><Text size="sm" c="dimmed">{t('detail.priority')}</Text></Group>
                <Badge variant="light">{task.priority || '—'}</Badge>
              </Group>
              <Group justify="space-between">
                <Group gap={4}><UserIcon size={14} /><Text size="sm" c="dimmed">{tc('labels.assignee')}</Text></Group>
                <Text size="sm" fw={500}>{task.assigneeId || '—'}</Text>
              </Group>
              <Group justify="space-between">
                <Group gap={4}><DueDateIcon size={14} /><Text size="sm" c="dimmed">{t('detail.dueDate')}</Text></Group>
                <Text size="sm" fw={500}>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : '—'}</Text>
              </Group>
              <Group justify="space-between">
                <Group gap={4}><TimeIcon size={14} /><Text size="sm" c="dimmed">{t('detail.estimatedHours')}</Text></Group>
                <Text size="sm" fw={500}>{task.estimatedHours || '—'}</Text>
              </Group>
            </Stack>
          </Paper>

          <Paper p="md" withBorder>
            <Stack gap="sm">
              <Group gap={4}>
                <ClockIcon size={14} />
                <Text size="xs" c="dimmed">{t('detail.created')}: {task.createdAt ? new Date(task.createdAt).toLocaleDateString() : '—'}</Text>
              </Group>
              <Group gap={4}>
                <ClockIcon size={14} />
                <Text size="xs" c="dimmed">{t('detail.updated')}: {task.updatedAt ? new Date(task.updatedAt).toLocaleDateString() : '—'}</Text>
              </Group>
              <Text size="xs" c="dimmed">{t('detail.version')}: v{task.version || 1}</Text>
            </Stack>
          </Paper>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}
