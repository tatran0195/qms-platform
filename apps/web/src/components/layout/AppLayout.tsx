// AppLayout — sidebar navigation + header with notification bell and language switcher
// Icons: @qms/icons (lucide-react based, ISC license)
import { Outlet, useNavigate, useLocation } from 'react-router';
import {
  AppShell,
  NavLink,
  Group,
  Text,
  Badge,
  ActionIcon,
  Menu,
  Stack,
  Avatar,
  Divider,
} from '@mantine/core';
import { useUnreadCount } from '@/hooks/useNotifications';
import { useAuth } from '@/hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../shared/LanguageSwitcher.js';
import {
  DashboardIcon,
  DocumentsIcon,
  ProjectsIcon,
  TasksIcon,
  QualityIcon,
  TrainingIcon,
  KnowledgeIcon,
  AuditIcon,
  NotificationIcon,
  LogoutIcon,
  UserCircleIcon,
  SettingsIcon,
} from '@qms/icons';

// Type-safe navigation items
const NAV_ITEMS = [
  { key: 'dashboard', path: '/', icon: DashboardIcon },
  { key: 'documents', path: '/documents', icon: DocumentsIcon },
  { key: 'projects', path: '/projects', icon: ProjectsIcon },
  { key: 'tasks', path: '/tasks', icon: TasksIcon },
  { key: 'quality', path: '/quality/capas', icon: QualityIcon },
  { key: 'training', path: '/training', icon: TrainingIcon },
  { key: 'knowledge', path: '/kb', icon: KnowledgeIcon },
  { key: 'audit', path: '/audit-log', icon: AuditIcon },
] as const;

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data: unreadData } = useUnreadCount();
  const { logout, user } = useAuth();
  const { t } = useTranslation('common');
  const unreadCount = (unreadData as any)?.data?.count || 0;

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 240, breakpoint: 'sm' }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Text fw={700} size="lg" c="blue.7">{t('app.name')}</Text>
          </Group>
          <Group gap="sm">
            <LanguageSwitcher />
            <Menu shadow="md" width={200}>
              <Menu.Target>
                <ActionIcon variant="subtle" size="lg" relative>
                  <NotificationIcon size={20} />
                  {unreadCount > 0 && (
                    <Badge
                      size="xs"
                      color="red"
                      circle
                      style={{ position: 'absolute', top: -4, right: -4 }}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </Badge>
                  )}
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{t('nav.dashboard')}</Menu.Label>
                <Menu.Item>
                  <Text size="xs" c="dimmed">No new notifications</Text>
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <Menu shadow="md" width={200}>
              <Menu.Target>
                <Avatar size="sm" color="blue" style={{ cursor: 'pointer' }}>
                  {user?.displayName?.[0] || user?.username?.[0] || 'U'}
                </Avatar>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>
                  <Group gap="xs">
                    <UserCircleIcon size={14} />
                    {user?.displayName || user?.email || 'User'}
                  </Group>
                </Menu.Label>
                <Menu.Item leftSection={<SettingsIcon size={14} />}>
                  {t('nav.dashboard')}
                </Menu.Item>
                <Divider />
                <Menu.Item
                  color="red"
                  leftSection={<LogoutIcon size={14} />}
                  onClick={handleLogout}
                >
                  Sign Out
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <Stack gap={4}>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              label={t(`nav.${item.key}`)}
              leftSection={<item.icon size={18} />}
              active={isActive(item.path)}
              onClick={() => navigate(item.path)}
              style={{ borderRadius: 6 }}
            />
          ))}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
