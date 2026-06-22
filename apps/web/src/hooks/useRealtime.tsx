// useRealtime — real-time event hooks using Socket.IO
// Subscribes to entity-specific events and invalidates React Query cache
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSocket } from './useSocket';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';

/**
 * Subscribe to real-time updates for a specific entity type.
 * Invalidates relevant React Query caches when events arrive.
 */
export function useEntityEvents(entityType: string, entityId?: string) {
  const { socket, isConnected } = useSocket();
  const queryClient = useQueryClient();
  const { t } = useTranslation('common');

  useEffect(() => {
    if (!socket || !isConnected) return;

    // Join entity room for targeted updates
    if (entityId) {
      socket.emit('join-room', { room: `entity:${entityType}:${entityId}` });
    }

    const eventHandlers: Record<string, (...args: any[]) => void> = {
      [`${entityType}:updated`]: ({ id }: { id: string }) => {
        queryClient.invalidateQueries({ queryKey: [entityType, id] });
        queryClient.invalidateQueries({ queryKey: [entityType] });
      },
      [`${entityType}:created`]: () => {
        queryClient.invalidateQueries({ queryKey: [entityType] });
      },
      [`${entityType}:deleted`]: ({ id }: { id: string }) => {
        queryClient.invalidateQueries({ queryKey: [entityType] });
        queryClient.removeQueries({ queryKey: [entityType, id] });
      },
    };

    for (const [event, handler] of Object.entries(eventHandlers)) {
      socket.on(event, handler);
    }

    return () => {
      if (entityId) {
        socket.emit('leave-room', { room: `entity:${entityType}:${entityId}` });
      }
      for (const [event, handler] of Object.entries(eventHandlers)) {
        socket.off(event, handler);
      }
    };
  }, [socket, isConnected, entityType, entityId, queryClient]);
}

/**
 * Subscribe to real-time notifications.
 * Shows toast notifications and keeps the unread count fresh.
 */
export function useNotificationEvents() {
  const { socket, isConnected } = useSocket();
  const queryClient = useQueryClient();
  const { t } = useTranslation('common');

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewNotification = (data: { title?: string; message?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      notifications.show({
        title: data.title || t('nav.dashboard'),
        message: data.message || 'New notification',
        autoClose: 5000,
      });
    };

    socket.on('notification:new', handleNewNotification);

    return () => {
      socket.off('notification:new', handleNewNotification);
    };
  }, [socket, isConnected, queryClient, t]);
}

/**
 * RealtimeBridge — mounts notification event listeners at the app root.
 * Place inside <SocketProvider> in main.tsx.
 */
export function RealtimeBridge({ children }: { children?: React.ReactNode }) {
  useNotificationEvents();
  return <>{children}</>;
}
