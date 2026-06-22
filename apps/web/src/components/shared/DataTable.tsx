// DataTable — reusable table with pagination, sorting, and selection
// Icons: @qms/icons (lucide-react based)
import { useState } from 'react';
import {
  Table,
  Pagination,
  Checkbox,
  Group,
  Text,
  Stack,
  Box,
} from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { ChevronUpIcon, ChevronDownIcon } from '@qms/icons';

export interface DataTableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  render?: (row: T) => React.ReactNode;
}

export interface DataTableProps<T extends Record<string, unknown>> {
  columns: DataTableColumn<T>[];
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onSort?: (key: string, direction: 'asc' | 'desc') => void;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  idKey?: string;
  emptyMessage?: string;
  loading?: boolean;
}

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  total,
  page,
  pageSize,
  onPageChange,
  onSort,
  selectable,
  selectedIds = [],
  onSelectionChange,
  idKey = 'id',
  emptyMessage,
  loading,
}: DataTableProps<T>) {
  const { t } = useTranslation('common');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const totalPages = Math.ceil(total / pageSize);
  const defaultEmptyMessage = t('pagination.noData');

  const handleSort = (key: string) => {
    const newDirection = sortKey === key && sortDirection === 'asc' ? 'desc' : 'asc';
    setSortKey(key);
    setSortDirection(newDirection);
    onSort?.(key, newDirection);
  };

  const allSelected = data.length > 0 && data.every((row) => selectedIds.includes(String(row[idKey])));
  const someSelected = data.some((row) => selectedIds.includes(String(row[idKey]))) && !allSelected;

  const toggleAll = () => {
    if (allSelected) {
      onSelectionChange?.([]);
    } else {
      onSelectionChange?.(data.map((row) => String(row[idKey])));
    }
  };

  const toggleOne = (id: string) => {
    if (selectedIds.includes(id)) {
      onSelectionChange?.(selectedIds.filter((i) => i !== id));
    } else {
      onSelectionChange?.([...selectedIds, id]);
    }
  };

  return (
    <Stack gap="sm">
      <Box style={{ overflowX: 'auto' }}>
        <Table highlightOnHover={!!data.length} striped>
          <Table.Thead>
            <Table.Tr>
              {selectable && (
                <Table.Th style={{ width: 40 }}>
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                  />
                </Table.Th>
              )}
              {columns.map((col) => (
                <Table.Th key={col.key} style={col.width ? { width: col.width } : undefined}>
                  {col.sortable ? (
                    <Group gap={4} style={{ cursor: 'pointer' }} onClick={() => handleSort(col.key)}>
                      <Text size="sm" fw={600}>
                        {col.label}
                      </Text>
                      {sortKey === col.key && (
                        sortDirection === 'asc' ? (
                          <ChevronUpIcon size={14} />
                        ) : (
                          <ChevronDownIcon size={14} />
                        )
                      )}
                    </Group>
                  ) : (
                    <Text size="sm" fw={600}>
                      {col.label}
                    </Text>
                  )}
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={columns.length + (selectable ? 1 : 0)}>
                  <Text c="dimmed" ta="center" py="lg">
                    {emptyMessage || defaultEmptyMessage}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ) : (
              data.map((row) => {
                const rowId = String(row[idKey]);
                return (
                  <Table.Tr key={rowId}>
                    {selectable && (
                      <Table.Td>
                        <Checkbox
                          checked={selectedIds.includes(rowId)}
                          onChange={() => toggleOne(rowId)}
                        />
                      </Table.Td>
                    )}
                    {columns.map((col) => (
                      <Table.Td key={col.key}>
                        {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                );
              })
            )}
          </Table.Tbody>
        </Table>
      </Box>

      {totalPages > 1 && (
        <Group justify="space-between" align="center">
          <Text size="sm" c="dimmed">
            {t('pagination.showing', { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, total), total })}
          </Text>
          <Pagination value={page} onChange={onPageChange} total={totalPages} size="sm" />
        </Group>
      )}
    </Stack>
  );
}
