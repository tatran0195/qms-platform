// CAPA Detail Page — full CAPA lifecycle with actions, root cause, effectiveness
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
  Divider,
  Stepper,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useCAPA } from '@/hooks/useCAPAs';
import { StatusBadge } from '@/components/shared/StatusBadge';
import {
  BackIcon,
  EditIcon,
  DeleteIcon,
  QualityIcon,
  BugIcon,
  WrenchIcon,
  TargetIcon,
  ClockIcon,
  UserIcon,
  TestIcon,
  ShieldAlertIcon,
} from '@qms/icons';

const CAPA_STEPS = [
  { name: 'open', label: 'Open' },
  { name: 'investigating', label: 'Investigating' },
  { name: 'action_planned', label: 'Action Planned' },
  { name: 'in_progress', label: 'In Progress' },
  { name: 'pending_verification', label: 'Verification' },
  { name: 'effectiveness_check', label: 'Effectiveness' },
  { name: 'closed', label: 'Closed' },
];

export default function CAPADetailPage() {
  const { t } = useTranslation('quality');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useCAPA(id!);
  const capa = (data as any)?.data?.capa || (data as any)?.data;

  if (isLoading) {
    return <Center><Loader /></Center>;
  }

  if (!capa) {
    return (
      <Stack align="center" py="xl">
        <QualityIcon size={48} />
        <Text c="dimmed">{t('detail.notFound')}</Text>
        <Button variant="subtle" onClick={() => navigate('/quality/capas')} leftSection={<BackIcon size={16} />}>
          {tc('actions.back')}
        </Button>
      </Stack>
    );
  }

  const currentStepIndex = CAPA_STEPS.findIndex((s) => s.name === capa.status);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="sm">
          <Button variant="subtle" onClick={() => navigate('/quality/capas')} leftSection={<BackIcon size={16} />}>
            {tc('actions.back')}
          </Button>
          <Title order={2}>{capa.title || capa.number}</Title>
          <StatusBadge status={capa.status} />
          <Badge variant="light" color={capa.capaType === 'corrective' ? 'orange' : 'blue'}>
            {capa.capaType === 'corrective' ? t('capaTypes.corrective') : t('capaTypes.preventive')}
          </Badge>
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

      {/* CAPA Lifecycle Stepper */}
      <Paper p="md" withBorder>
        <Stepper active={currentStepIndex} orientation="horizontal">
          {CAPA_STEPS.map((step) => (
            <Stepper.Step key={step.name} label={t(`capaSteps.${step.name}`)} />
          ))}
        </Stepper>
      </Paper>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        {/* Description & Root Cause */}
        <Stack gap="md">
          <Paper p="md" withBorder>
            <Title order={4} mb="md">{t('detail.description')}</Title>
            <Text c="dimmed">
              {capa.description || t('detail.noDescription')}
            </Text>
            <Group mt="md" gap="xl">
              <Group gap={4}><ClockIcon size={14} /><Text size="xs" c="dimmed">v{capa.version || 1}</Text></Group>
              <Group gap={4}><UserIcon size={14} /><Text size="xs" c="dimmed">{tc('labels.createdBy')}: {capa.createdBy || '—'}</Text></Group>
            </Group>
          </Paper>

          <Paper p="md" withBorder>
            <Title order={4} mb="md">
              <Group gap="sm"><BugIcon size={18} />{t('detail.rootCauseAnalysis')}</Group>
            </Title>
            <Text c="dimmed">
              {capa.rootCause || t('detail.noRootCause')}
            </Text>
          </Paper>
        </Stack>

        {/* Actions & Details */}
        <Stack gap="md">
          <Paper p="md" withBorder>
            <Title order={4} mb="md">
              <Group gap="sm"><WrenchIcon size={18} />{t('detail.actions')}</Group>
            </Title>
            <Text size="sm" c="dimmed">
              {t('detail.actionsPlaceholder')}
            </Text>
          </Paper>

          <Paper p="md" withBorder>
            <Title order={5} mb="md">{t('detail.actionDetails')}</Title>
            <Stack gap="sm">
              <Group justify="space-between">
                <Group gap={4}><TargetIcon size={14} /><Text size="sm" c="dimmed">{t('detail.source')}</Text></Group>
                <Text size="sm" fw={500}>{capa.source || '—'}</Text>
              </Group>
              <Group justify="space-between">
                <Group gap={4}><ClockIcon size={14} /><Text size="sm" c="dimmed">{t('detail.targetDate')}</Text></Group>
                <Text size="sm" fw={500}>{capa.targetDate ? new Date(capa.targetDate).toLocaleDateString() : '—'}</Text>
              </Group>
              <Group justify="space-between">
                <Group gap={4}><ShieldAlertIcon size={14} /><Text size="sm" c="dimmed">{tc('labels.severity')}</Text></Group>
                <Badge variant="light">{capa.severity || '—'}</Badge>
              </Group>
            </Stack>
          </Paper>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}
