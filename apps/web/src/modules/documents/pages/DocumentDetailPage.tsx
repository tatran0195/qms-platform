// Document Detail Page — view document with workflow actions
// Icons: @qms/icons (lucide-react based)
import { useParams, useNavigate } from 'react-router';
import {
  Title,
  Stack,
  Paper,
  Group,
  Text,
  Button,
  Divider,
  Badge,
  LoadingOverlay,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useDocument, useSubmitDocument } from '@/hooks/useDocuments';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { WorkflowStepper } from '@/components/shared/WorkflowStepper';
import {
  BackIcon,
  EditIcon,
  SubmitIcon,
  ApproveIcon,
  DownloadIcon,
  DocumentsIcon,
  ClockIcon,
  UserIcon,
} from '@qms/icons';

export default function DocumentDetailPage() {
  const { t } = useTranslation('documents');
  const { t: tc } = useTranslation('common');
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading } = useDocument(id!);
  const submitMutation = useSubmitDocument();

  const doc = (data as any)?.data;
  const document = doc?.document || doc;

  const handleSubmitForReview = () => {
    if (id && document?.version) {
      submitMutation.mutate({ id, version: document.version });
    }
  };

  if (isLoading) return <LoadingOverlay visible />;
  if (!document) {
    return (
      <Stack align="center" py="xl">
        <DocumentsIcon size={48} />
        <Text c="dimmed">{t('detail.notFound')}</Text>
        <Button variant="subtle" onClick={() => navigate('/documents')} leftSection={<BackIcon size={16} />}>
          {tc('actions.back')}
        </Button>
      </Stack>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group gap="sm">
          <Button variant="subtle" onClick={() => navigate('/documents')} leftSection={<BackIcon size={16} />}>
            {tc('actions.back')}
          </Button>
          <Title order={2}>{document.title}</Title>
        </Group>
        <Group gap="xs">
          {document.status === 'draft' && (
            <Button
              onClick={handleSubmitForReview}
              loading={submitMutation.isPending}
              leftSection={<SubmitIcon size={16} />}
            >
              {t('detail.submitForReview')}
            </Button>
          )}
          {document.status === 'in_review' && (
            <>
              <Button color="green" leftSection={<ApproveIcon size={16} />}>
                {tc('actions.approve')}
              </Button>
              <Button color="red" leftSection={<EditIcon size={16} />}>
                {tc('actions.reject')}
              </Button>
            </>
          )}
          <Button variant="subtle" leftSection={<DownloadIcon size={16} />}>
            {tc('actions.download')}
          </Button>
        </Group>
      </Group>

      <Paper p="md" withBorder>
        <Stack gap="sm">
          <Group>
            <Text fw={600}>{t('detail.numberLabel')}:</Text>
            <Text>{document.number || '—'}</Text>
            <Divider orientation="vertical" />
            <Text fw={600}>{tc('labels.status')}:</Text>
            <StatusBadge status={document.status} />
            <Divider orientation="vertical" />
            <Group gap={4}>
              <ClockIcon size={14} />
              <Text fw={600}>{t('detail.versionLabel')}:</Text>
              <Text>v{document.version || 1}</Text>
            </Group>
          </Group>
          <Divider />
          <Group>
            <Group gap={4}>
              <UserIcon size={14} />
              <Text fw={600}>{t('detail.createdLabel')}:</Text>
              <Text>{document.createdAt ? new Date(document.createdAt).toLocaleDateString() : '—'}</Text>
            </Group>
          </Group>
          <Divider />
          <Text fw={600}>{t('detail.descriptionLabel')}</Text>
          <Text c="dimmed">
            {document.description || tc('messages.noDescription')}
          </Text>
        </Stack>
      </Paper>

      {document.workflow && (
        <Paper p="md" withBorder>
          <Title order={4} mb="md">Workflow</Title>
          <WorkflowStepper
            steps={document.workflow.steps || []}
            transitions={document.workflow.transitions || []}
            currentState={document.status}
            onTransition={() => {}}
          />
        </Paper>
      )}
    </Stack>
  );
}
