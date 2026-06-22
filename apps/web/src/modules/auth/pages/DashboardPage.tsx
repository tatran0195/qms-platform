// Dashboard Page — overview cards and recent activity
// Icons: @qms/icons (lucide-react based)
import { Group, Title, Stack, Paper, Text, SimpleGrid, Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import {
  DashboardIcon,
  DocumentsIcon,
  ProjectsIcon,
  TasksIcon,
  QualityIcon,
  TrendingUpIcon,
  ActivityIcon,
} from '@qms/icons';

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  trend?: string;
}

function StatCard({ icon, label, value, trend }: StatCardProps) {
  return (
    <Paper p="md" withBorder>
      <Group justify="space-between" mb="xs">
        <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
          {label}
        </Text>
        {icon}
      </Group>
      <Text fw={700} size="xl">
        {value}
      </Text>
      {trend && (
        <Group gap={4} mt={4}>
          <TrendingUpIcon size={14} />
          <Text size="xs" c="green">
            {trend}
          </Text>
        </Group>
      )}
    </Paper>
  );
}

export default function DashboardPage() {
  const { t } = useTranslation('common');

  return (
    <Stack gap="lg">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <DashboardIcon size={28} />
            {t('nav.dashboard')}
          </Group>
        </Title>
        <Badge variant="light" size="lg" leftSection={<ActivityIcon size={14} />}>
          Live
        </Badge>
      </Group>

      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
        <StatCard
          icon={<DocumentsIcon size={20} />}
          label={t('nav.documents')}
          value={0}
        />
        <StatCard
          icon={<ProjectsIcon size={20} />}
          label={t('nav.projects')}
          value={0}
        />
        <StatCard
          icon={<TasksIcon size={20} />}
          label={t('nav.tasks')}
          value={0}
        />
        <StatCard
          icon={<QualityIcon size={20} />}
          label={t('nav.quality')}
          value={0}
        />
      </SimpleGrid>

      <Paper p="xl" withBorder>
        <Text c="dimmed" ta="center">
          Recent activity will appear here
        </Text>
      </Paper>
    </Stack>
  );
}
