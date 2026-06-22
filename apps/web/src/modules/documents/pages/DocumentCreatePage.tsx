// Document Create Page — form for creating a new document
// Icons: @qms/icons (lucide-react based)
import { useState } from 'react';
import {
  Title,
  Stack,
  Paper,
  TextInput,
  Textarea,
  Select,
  Button,
  Group,
  Alert,
  TagsInput,
} from '@mantine/core';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useCreateDocument } from '@/hooks/useDocuments';
import {
  CreateIcon,
  BackIcon,
  SaveIcon,
  AlertIcon,
  DocumentCreateIcon,
} from '@qms/icons';

const CATEGORIES = [
  { value: 'quality_manual', label: 'Quality Manual' },
  { value: 'procedures', label: 'Procedures' },
  { value: 'work_instructions', label: 'Work Instructions' },
  { value: 'forms', label: 'Forms' },
  { value: 'cae', label: 'CAE Methods' },
  { value: 'software', label: 'Software' },
  { value: 'audit_reports', label: 'Audit Reports' },
  { value: 'training', label: 'Training Records' },
];

const FORMATS = [
  { value: 'markdown', label: 'Markdown' },
  { value: 'html', label: 'HTML' },
];

export default function DocumentCreatePage() {
  const { t } = useTranslation('documents');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const createMutation = useCreateDocument();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [format, setFormat] = useState('markdown');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title || title.length < 3) { setError(t('create.titleRequired')); return; }
    if (!category) { setError(t('create.categoryRequired')); return; }
    if (!content) { setError(t('create.contentRequired')); return; }

    try {
      await createMutation.mutateAsync({
        title,
        description,
        category,
        format,
        content: { format, body: content },
        tags,
      });
      navigate('/documents');
    } catch (err: any) {
      setError(t('create.createFailed'));
    }
  };

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>
          <Group gap="sm">
            <DocumentCreateIcon size={28} />
            {t('create.title')}
          </Group>
        </Title>
        <Button variant="subtle" onClick={() => navigate('/documents')} leftSection={<BackIcon size={16} />}>
          {tc('actions.back')}
        </Button>
      </Group>

      {error && (
        <Alert color="red" icon={<AlertIcon size={16} />}>
          {error}
        </Alert>
      )}

      <Paper p="md" withBorder>
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <TextInput
              label={t('create.titleLabel')}
              placeholder={t('create.titlePlaceholder')}
              value={title}
              onChange={(e) => setTitle(e.currentTarget.value)}
              required
            />
            <Textarea
              label={t('create.descriptionLabel')}
              placeholder={t('create.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.currentTarget.value)}
              minRows={2}
            />
            <Group grow>
              <Select
                label={t('create.categoryLabel')}
                placeholder={t('create.categoryPlaceholder')}
                data={CATEGORIES}
                value={category}
                onChange={setCategory}
                required
              />
              <Select
                label={t('create.formatLabel')}
                data={FORMATS}
                value={format}
                onChange={(v) => setFormat(v || 'markdown')}
              />
            </Group>
            <Textarea
              label={t('create.contentLabel')}
              placeholder={t('create.contentPlaceholder')}
              value={content}
              onChange={(e) => setContent(e.currentTarget.value)}
              minRows={8}
              required
            />
            <TagsInput
              label={t('create.tagsLabel')}
              placeholder={t('create.tagsPlaceholder')}
              value={tags}
              onChange={setTags}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => navigate('/documents')}>
                {tc('actions.cancel')}
              </Button>
              <Button type="submit" loading={createMutation.isPending} leftSection={<SaveIcon size={16} />}>
                {t('create.createButton')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
