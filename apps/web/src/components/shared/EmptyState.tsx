// EmptyState — reusable empty state placeholder with illustration
import { Stack, Text, Group, Button } from '@mantine/core';
import { type LucideIcon } from '@qms/icons';
import { CreateIcon } from '@qms/icons';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Stack align="center" gap="md" py="xl">
      <Icon size={48} color="var(--mantine-color-gray-4)" strokeWidth={1.2} />
      <Stack align="center" gap={4}>
        <Text fw={600} size="lg" c="dimmed">{title}</Text>
        {description && (
          <Text size="sm" c="dimmed" ta="center" maw={400}>{description}</Text>
        )}
      </Stack>
      {actionLabel && onAction && (
        <Button leftSection={<CreateIcon size={16} />} onClick={onAction} size="sm">
          {actionLabel}
        </Button>
      )}
    </Stack>
  );
}
