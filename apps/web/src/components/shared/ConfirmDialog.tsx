// ConfirmDialog — reusable confirmation modal for destructive actions
// Uses Mantine modals manager for consistent UX across the app
import { Group, Button, Stack, Text, Modal } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { AlertIcon, DeleteIcon } from '@qms/icons';

interface ConfirmDialogProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  loading?: boolean;
}

const variantConfig = {
  danger: { color: 'red' as const, icon: <DeleteIcon size={24} /> },
  warning: { color: 'orange' as const, icon: <AlertIcon size={24} /> },
  info: { color: 'blue' as const, icon: <AlertIcon size={24} /> },
};

export function ConfirmDialog({
  opened,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  loading,
}: ConfirmDialogProps) {
  const { t } = useTranslation('common');
  const config = variantConfig[variant];

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={title || t('actions.confirm')}
      size="sm"
      centered
    >
      <Stack gap="md">
        <Group gap="sm">
          <div style={{ color: `var(--mantine-color-${config.color}-6)` }}>
            {config.icon}
          </div>
          <Text size="sm">{message}</Text>
        </Group>
        <Group justify="flex-end" gap="xs">
          <Button variant="default" onClick={onClose} size="sm">
            {cancelLabel || t('actions.cancel')}
          </Button>
          <Button
            color={config.color}
            onClick={onConfirm}
            loading={loading}
            size="sm"
          >
            {confirmLabel || t('actions.confirm')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
