// Project Detail Page — overview, members, milestones, deliverables
// Icons: @qms/icons (lucide-react based)
import { useParams, useNavigate } from 'react-router';
import {
  Title,
  Text,
  Stack,
  Group,
  Button,
  Badge,
  Paper,
  SimpleGrid,
  Loader,
  Center,
  ActionIcon,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useProject } from '@/hooks/useProjects';
import { StatusBadge } from '@/components/shared/StatusBadge';
import {
  BackIcon,
  EditIcon,
  DeleteIcon,
  ProjectsIcon,
  ClockIcon,
  UserIcon,
  CalendarIcon,
  PackageIcon,
} from '@qms/icons';

export default function ProjectDetailPage() {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useProject(id!);
  const project = (data as any)?.data?.project || (data as any)?.data;

  if (isLoading) {
    return <Center><Loader /></Center>;
  }

  if (!project) {
    return (
      <Stack align="center" py="xl">
        <ProjectsIcon size={48} />
        <Text c="dimmed">{t('detail.notFound')}</Text>
        <Button variant="subtle" onClick={() => navigate('/projects')} leftSection={<BackIcon size={16} />}>
          {tc('actions.back')}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="sm">
          <Button variant="subtle" onClick={() => navigate('/projects')} leftSection={<BackIcon size={16} />}>
            {tc('actions.back')}
          </Button>
          <Title order={2}>{project.name}</Title>
          <StatusBadge status={project.status} />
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

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Paper p="md" withBorder>
          <Title order={4} mb="md">{t('detail.projectDetails')}</Title>
          <Stack gap="sm">
            <Group justify="space-between">
              <Group gap={4}><UserIcon size={14} /><Text size="sm" c="dimmed">{t('detail.customer')}</Text></Group>
              <Text size="sm" fw={500}>{project.customer || '—'}</Text>
            </Group>
            <Group justify="space-between">
              <Group gap={4}><CalendarIcon size={14} /><Text size="sm" c="dimmed">{t('detail.startDate')}</Text></Group>
              <Text size="sm" fw={500}>{project.startDate ? new Date(project.startDate).toLocaleDateString() : '—'}</Text>
            </Group>
            <Group justify="space-between">
              <Group gap={4}><CalendarIcon size={14} /><Text size="sm" c="dimmed">{t('detail.endDate')}</Text></Group>
              <Text size="sm" fw={500}>{project.endDate ? new Date(project.endDate).toLocaleDateString() : '—'}</Text>
            </Group>
            <Group justify="space-between">
              <Group gap={4}><PackageIcon size={14} /><Text size="sm" c="dimmed">{t('detail.hqProject')}</Text></Group>
              <Badge variant="light">{project.hqProject || '—'}</Badge>
            </Group>
          </Stack>
        </Paper>

        <Paper p="md" withBorder>
          <Title order={4} mb="md">{t('detail.description')}</Title>
          <Text c="dimmed">
            {project.description || t('detail.noDescription')}
          </Text>
          <Group mt="md" gap="xl">
            <Group gap={4}>
              <ClockIcon size={14} />
              <Text size="xs" c="dimmed">{t('detail.created')}: {project.createdAt ? new Date(project.createdAt).toLocaleDateString() : '—'}</Text>
            </Group>
            <Group gap={4}>
              <ClockIcon size={14} />
              <Text size="xs" c="dimmed">{t('detail.updated')}: {project.updatedAt ? new Date(project.updatedAt).toLocaleDateString() : '—'}</Text>
            </Group>
            <Text size="xs" c="dimmed">{t('detail.version')}: v{project.version || 1}</Text>
          </Group>
        </Paper>
      </SimpleGrid>
    </Stack>
  );
}
