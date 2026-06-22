// VersionDiffViewer — document version comparison for ISO 9001 document control
// Shows side-by-side or unified diff between two document versions
import { useState } from 'react';
import {
  Stack,
  Group,
  Text,
  Paper,
  SegmentedControl,
  Badge,
  ScrollArea,
  Box,
  Title,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import {
  ClockIcon,
  UserIcon,
  BackIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@qms/icons';

interface VersionInfo {
  version: number;
  content: string;
  changeDescription?: string;
  changeReason?: string;
  modifiedBy?: string;
  modifiedAt?: string;
}

interface VersionDiffViewerProps {
  fromVersion: VersionInfo;
  toVersion: VersionInfo;
}

function computeLineDiff(oldText: string, newText: string) {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const maxLen = Math.max(oldLines.length, newLines.length);
  const result: { type: 'unchanged' | 'added' | 'removed'; oldLine?: string; newLine?: string; lineNum: number }[] = [];

  for (let i = 0; i < maxLen; i++) {
    const oldLine = oldLines[i];
    const newLine = newLines[i];

    if (oldLine === newLine) {
      result.push({ type: 'unchanged', oldLine, newLine, lineNum: i + 1 });
    } else {
      if (oldLine !== undefined) result.push({ type: 'removed', oldLine, lineNum: i + 1 });
      if (newLine !== undefined) result.push({ type: 'added', newLine, lineNum: i + 1 });
    }
  }

  return result;
}

export function VersionDiffViewer({ fromVersion, toVersion }: VersionDiffViewerProps) {
  const { t } = useTranslation('documents');
  const [mode, setMode] = useState<'unified' | 'side-by-side'>('unified');

  const diff = computeLineDiff(fromVersion.content, toVersion.content);
  const additions = diff.filter((d) => d.type === 'added').length;
  const removals = diff.filter((d) => d.type === 'removed').length;

  return (
    <Stack gap="md">
      {/* Header */}
      <Group justify="space-between">
        <Group gap="sm">
          <Title order={4}>Version Comparison</Title>
          <Badge variant="light" color="red" size="sm">-{removals}</Badge>
          <Badge variant="light" color="green" size="sm">+{additions}</Badge>
        </Group>
        <SegmentedControl
          size="xs"
          value={mode}
          onChange={(v) => setMode(v as 'unified' | 'side-by-side')}
          data={[
            { label: 'Unified', value: 'unified' },
            { label: 'Side by Side', value: 'side-by-side' },
          ]}
        />
      </Group>

      {/* Version metadata */}
      <Group gap="md">
        <Paper p="xs" withBorder>
          <Group gap="xs">
            <ChevronLeftIcon size={14} />
            <Badge variant="outline">v{fromVersion.version}</Badge>
            {fromVersion.modifiedBy && (
              <Group gap={4}>
                <UserIcon size={12} />
                <Text size="xs" c="dimmed">{fromVersion.modifiedBy}</Text>
              </Group>
            )}
            {fromVersion.modifiedAt && (
              <Group gap={4}>
                <ClockIcon size={12} />
                <Text size="xs" c="dimmed">{new Date(fromVersion.modifiedAt).toLocaleDateString()}</Text>
              </Group>
            )}
          </Group>
          {fromVersion.changeDescription && (
            <Text size="xs" c="dimmed" mt={4}>{fromVersion.changeDescription}</Text>
          )}
        </Paper>
        <Text c="dimmed">→</Text>
        <Paper p="xs" withBorder>
          <Group gap="xs">
            <ChevronRightIcon size={14} />
            <Badge variant="light">v{toVersion.version}</Badge>
            {toVersion.modifiedBy && (
              <Group gap={4}>
                <UserIcon size={12} />
                <Text size="xs" c="dimmed">{toVersion.modifiedBy}</Text>
              </Group>
            )}
            {toVersion.modifiedAt && (
              <Group gap={4}>
                <ClockIcon size={12} />
                <Text size="xs" c="dimmed">{new Date(toVersion.modifiedAt).toLocaleDateString()}</Text>
              </Group>
            )}
          </Group>
          {toVersion.changeDescription && (
            <Text size="xs" c="dimmed" mt={4}>{toVersion.changeDescription}</Text>
          )}
        </Paper>
      </Group>

      {/* Diff output */}
      <Paper withBorder style={{ overflow: 'hidden' }}>
        <ScrollArea h={400}>
          {mode === 'unified' ? (
            <Box style={{ fontFamily: 'monospace', fontSize: 12 }}>
              {diff.map((line, i) => (
                <Box
                  key={i}
                  style={{
                    padding: '2px 12px',
                    backgroundColor:
                      line.type === 'removed'
                        ? 'var(--mantine-color-red-0)'
                        : line.type === 'added'
                          ? 'var(--mantine-color-green-0)'
                          : 'transparent',
                    borderLeft:
                      line.type === 'removed'
                        ? '3px solid var(--mantine-color-red-4)'
                        : line.type === 'added'
                          ? '3px solid var(--mantine-color-green-4)'
                          : '3px solid transparent',
                  }}
                >
                  <Text size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                    {line.type === 'removed' ? '- ' : line.type === 'added' ? '+ ' : '  '}
                    {line.oldLine || line.newLine}
                  </Text>
                </Box>
              ))}
            </Box>
          ) : (
            <Group gap={0} align="flex-start">
              <Box style={{ flex: 1, fontFamily: 'monospace', fontSize: 12, borderRight: '1px solid var(--mantine-color-gray-3)' }}>
                {diff.map((line, i) => (
                  <Box
                    key={i}
                    style={{
                      padding: '2px 12px',
                      backgroundColor: line.type === 'removed' ? 'var(--mantine-color-red-0)' : 'transparent',
                    }}
                  >
                    <Text size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                      {line.oldLine || ''}
                    </Text>
                  </Box>
                ))}
              </Box>
              <Box style={{ flex: 1, fontFamily: 'monospace', fontSize: 12 }}>
                {diff.map((line, i) => (
                  <Box
                    key={i}
                    style={{
                      padding: '2px 12px',
                      backgroundColor: line.type === 'added' ? 'var(--mantine-color-green-0)' : 'transparent',
                    }}
                  >
                    <Text size="xs" style={{ whiteSpace: 'pre-wrap' }}>
                      {line.newLine || ''}
                    </Text>
                  </Box>
                ))}
              </Box>
            </Group>
          )}
        </ScrollArea>
      </Paper>

      {toVersion.changeReason && (
        <Paper p="sm" withBorder bg="gray.0">
          <Text size="xs" fw={600}>Change Reason:</Text>
          <Text size="xs" c="dimmed">{toVersion.changeReason}</Text>
        </Paper>
      )}
    </Stack>
  );
}
