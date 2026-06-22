// StatusBadge — color-coded status display for all entity types
// Uses i18n for status label translation
import { Badge } from '@mantine/core';
import { useTranslation } from 'react-i18next';

const statusColorMap: Record<string, string> = {
  // Document statuses
  draft: 'gray',
  in_review: 'yellow',
  approved: 'green',
  published: 'blue',
  rejected: 'red',
  archived: 'dark',
  superseded: 'violet',

  // Project statuses
  planning: 'gray',
  active: 'green',
  on_hold: 'yellow',
  completed: 'blue',
  cancelled: 'red',
  closed: 'dark',

  // Task statuses
  todo: 'gray',
  in_progress: 'yellow',
  blocked: 'red',
  done: 'green',

  // CAPA statuses
  open: 'gray',
  investigating: 'yellow',
  action_planned: 'orange',
  pending_verification: 'cyan',
  effectiveness_check: 'teal',

  // NCR statuses
  identified: 'gray',
  under_investigation: 'yellow',
  action_required: 'orange',
  action_in_progress: 'yellow',
  verification_pending: 'cyan',
  escalated: 'red',

  // Workflow statuses
  running: 'yellow',
  error: 'red',

  // Training statuses
  not_started: 'gray',
  expired: 'red',
  failed: 'red',
  pending_validation: 'yellow',
  validated: 'green',

  // Audit action types
  create: 'green',
  update: 'blue',
  delete: 'red',
  approve: 'teal',
  reject: 'orange',
  transition: 'violet',
};

interface StatusBadgeProps {
  status: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const { t } = useTranslation('common');
  const color = statusColorMap[status] || 'gray';

  // Try i18n key first, fallback to prettified status
  const i18nKey = `status.${status}`;
  const label = t(i18nKey, status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

  return (
    <Badge color={color} variant="light" size={size}>
      {label}
    </Badge>
  );
}
