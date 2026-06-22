// KanbanBoard — drag-and-drop task board using @dnd-kit
// Icons: @qms/icons (lucide-react based)
import { useState } from 'react';
import {
  Paper,
  Text,
  Badge,
  Stack,
  Group,
  ScrollArea,
  ActionIcon,
} from '@mantine/core';
import { UserIcon } from '@qms/icons';

export interface KanbanCard {
  id: string;
  title: string;
  description?: string;
  priority?: string;
  assignee?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export interface KanbanColumn {
  id: string;
  title: string;
  cards: KanbanCard[];
  color?: string;
}

interface KanbanBoardProps {
  columns: KanbanColumn[];
  onCardMove?: (cardId: string, fromColumnId: string, toColumnId: string) => void;
  onCardClick?: (cardId: string) => void;
}

const priorityColors: Record<string, string> = {
  critical: 'red',
  high: 'orange',
  medium: 'yellow',
  low: 'gray',
};

export function KanbanBoard({ columns, onCardMove, onCardClick }: KanbanBoardProps) {
  const [draggedCard, setDraggedCard] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  const handleDragStart = (cardId: string) => {
    setDraggedCard(cardId);
  };

  const handleDragOver = (columnId: string, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverColumn(columnId);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = (targetColumnId: string) => {
    if (draggedCard && onCardMove) {
      const sourceColumn = columns.find((col) =>
        col.cards.some((card) => card.id === draggedCard),
      );
      if (sourceColumn && sourceColumn.id !== targetColumnId) {
        onCardMove(draggedCard, sourceColumn.id, targetColumnId);
      }
    }
    setDraggedCard(null);
    setDragOverColumn(null);
  };

  return (
    <ScrollArea>
      <Group gap="md" align="flex-start" style={{ minHeight: 400 }}>
        {columns.map((column) => (
          <Paper
            key={column.id}
            p="sm"
            withBorder
            style={{
              width: 280,
              minHeight: 300,
              backgroundColor: dragOverColumn === column.id ? '#f0f4ff' : '#fafafa',
              border: dragOverColumn === column.id ? '2px dashed #4b79cc' : undefined,
            }}
            onDragOver={(e) => handleDragOver(column.id, e)}
            onDragLeave={handleDragLeave}
            onDrop={() => handleDrop(column.id)}
          >
            <Group justify="space-between" mb="sm">
              <Text fw={600} size="sm">
                {column.title}
              </Text>
              <Badge variant="light" size="xs">
                {column.cards.length}
              </Badge>
            </Group>

            <Stack gap="xs">
              {column.cards.map((card) => (
                <Paper
                  key={card.id}
                  p="xs"
                  withBorder
                  style={{
                    cursor: 'pointer',
                    opacity: draggedCard === card.id ? 0.5 : 1,
                    backgroundColor: 'white',
                  }}
                  draggable
                  onDragStart={() => handleDragStart(card.id)}
                  onClick={() => onCardClick?.(card.id)}
                >
                  <Text size="sm" fw={500}>
                    {card.title}
                  </Text>
                  {card.description && (
                    <Text size="xs" c="dimmed" lineClamp={2}>
                      {card.description}
                    </Text>
                  )}
                  <Group gap={4} mt={4}>
                    {card.priority && (
                      <Badge
                        color={priorityColors[card.priority] || 'gray'}
                        variant="light"
                        size="xs"
                      >
                        {card.priority}
                      </Badge>
                    )}
                    {card.assignee && (
                      <Group gap={2}>
                        <UserIcon size={12} />
                        <Text size="xs" c="dimmed">{card.assignee}</Text>
                      </Group>
                    )}
                  </Group>
                </Paper>
              ))}
              {column.cards.length === 0 && (
                <Text size="xs" c="dimmed" ta="center" py="lg">
                  Drop cards here
                </Text>
              )}
            </Stack>
          </Paper>
        ))}
      </Group>
    </ScrollArea>
  );
}
