// DocumentPrintView — print-friendly document layout for ISO 9001 compliance
// Renders a clean, paginated document with header/footer, control number, version
import { Paper, Stack, Group, Text, Divider, Badge, Box } from '@mantine/core';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ClockIcon, UserIcon, DocumentSpreadsheetIcon } from '@qms/icons';

interface DocumentPrintViewProps {
  documentNumber: string;
  title: string;
  description?: string;
  status: string;
  version: number;
  category?: string;
  content?: string;
  owner?: string;
  reviewer?: string;
  approver?: string;
  effectiveDate?: string;
  nextReviewDate?: string;
  createdAt?: string;
  updatedAt?: string;
  tenantName?: string;
}

export function DocumentPrintView({
  documentNumber,
  title,
  description,
  status,
  version,
  category,
  content,
  owner,
  reviewer,
  approver,
  effectiveDate,
  nextReviewDate,
  createdAt,
  updatedAt,
  tenantName = 'QMS Platform',
}: DocumentPrintViewProps) {
  return (
    <Paper
      p="xl"
      id="document-print-view"
      style={{
        maxWidth: 800,
        margin: '0 auto',
        // Print-specific styles via CSS
      }}
    >
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #document-print-view, #document-print-view * { visibility: visible; }
          #document-print-view { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Document Header */}
      <Stack gap="xs" mb="lg">
        <Group justify="space-between">
          <Text size="xs" c="dimmed">{tenantName}</Text>
          <Group gap="xs">
            <StatusBadge status={status} size="xs" />
            <Badge variant="outline" size="xs">v{version}</Badge>
          </Group>
        </Group>
        <Divider />
        <Text size="lg" fw={700}>{documentNumber}</Text>
        <Title order={3}>{title}</Title>
        {description && <Text size="sm" c="dimmed">{description}</Text>}
      </Stack>

      {/* Control Information */}
      <Paper p="sm" withBorder bg="gray.0" mb="lg">
        <Group gap="xl">
          {owner && (
            <Group gap={4}>
              <UserIcon size={12} />
              <Text size="xs" fw={600}>Owner:</Text>
              <Text size="xs">{owner}</Text>
            </Group>
          )}
          {reviewer && (
            <Group gap={4}>
              <UserIcon size={12} />
              <Text size="xs" fw={600}>Reviewer:</Text>
              <Text size="xs">{reviewer}</Text>
            </Group>
          )}
          {approver && (
            <Group gap={4}>
              <UserIcon size={12} />
              <Text size="xs" fw={600}>Approver:</Text>
              <Text size="xs">{approver}</Text>
            </Group>
          )}
          {effectiveDate && (
            <Group gap={4}>
              <ClockIcon size={12} />
              <Text size="xs" fw={600}>Effective:</Text>
              <Text size="xs">{new Date(effectiveDate).toLocaleDateString()}</Text>
            </Group>
          )}
          {nextReviewDate && (
            <Group gap={4}>
              <ClockIcon size={12} />
              <Text size="xs" fw={600}>Next Review:</Text>
              <Text size="xs">{new Date(nextReviewDate).toLocaleDateString()}</Text>
            </Group>
          )}
        </Group>
      </Paper>

      {/* Document Content */}
      <Box style={{ lineHeight: 1.8, fontSize: 14 }}>
        {content ? (
          <div dangerouslySetInnerHTML={{ __html: content }} />
        ) : (
          <Text c="dimmed" fs="italic">No content available.</Text>
        )}
      </Box>

      {/* Footer */}
      <Divider my="lg" />
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {documentNumber} — Version {version}
        </Text>
        <Text size="xs" c="dimmed">
          {updatedAt ? `Last updated: ${new Date(updatedAt).toLocaleDateString()}` : `Created: ${createdAt ? new Date(createdAt).toLocaleDateString() : 'N/A'}`}
        </Text>
        <Text size="xs" c="dimmed" className="no-print">
          This document is controlled. Printed copies are uncontrolled.
        </Text>
      </Group>
    </Paper>
  );
}
