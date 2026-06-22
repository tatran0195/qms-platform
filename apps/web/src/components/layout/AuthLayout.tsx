// AuthLayout — centered layout for login/register with language switcher
import { Center, Paper, Container, Group, Text, Box } from '@mantine/core';
import { Outlet } from 'react-router';
import { LanguageSwitcher } from '../shared/LanguageSwitcher.js';
import { useTranslation } from 'react-i18next';

export function AuthLayout() {
  const { t } = useTranslation('common');

  return (
    <Center mih="100vh">
      <Container size={420} w="100%">
        <Group justify="space-between" mb="md">
          <Text fw={700} size="lg" c="blue.7">{t('app.name')}</Text>
          <LanguageSwitcher />
        </Group>
        <Paper radius="md" p="xl" withBorder>
          <Outlet />
        </Paper>
      </Container>
    </Center>
  );
}
