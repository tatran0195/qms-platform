// 404 Not Found Page — shown for unmatched routes
import { Container, Title, Text, Stack, Button, Group } from '@mantine/core';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SearchIcon2, BackIcon, HomeIcon } from '@qms/icons';

export default function NotFoundPage() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <Container size={520} py="xl">
      <Stack align="center" gap="md">
        <SearchIcon2 size={64} color="var(--mantine-color-gray-5)" />
        <Title order={2}>404 — Page Not Found</Title>
        <Text c="dimmed" ta="center">
          {t('messages.notFound', { resource: 'Page' })}
        </Text>
        <Group gap="sm">
          <Button variant="default" onClick={() => navigate(-1)} leftSection={<BackIcon size={16} />}>
            {t('actions.back')}
          </Button>
          <Button onClick={() => navigate('/')} leftSection={<HomeIcon size={16} />}>
            {t('nav.dashboard')}
          </Button>
        </Group>
      </Stack>
    </Container>
  );
}
