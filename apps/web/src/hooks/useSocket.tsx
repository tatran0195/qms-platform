// Socket.IO hook — cookie-based auth, auto-reconnect
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  isConnected: false,
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

    const socket = io(apiUrl, {
      // Auth via cookie — sent automatically (credentials: include)
      transports: ['websocket'],
      withCredentials: true,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      console.log('[Socket] Connected');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
      console.log('[Socket] Disconnected');
    });

    // Real-time event handlers — invalidate React Query cache
    socket.on('document:updated', ({ documentId }: { documentId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['documents', 'detail', documentId] });
    });

    socket.on('task:assigned', ({ taskId }: { taskId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'detail', taskId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'list'] });
    });

    socket.on('task:status-changed', ({ taskId }: { taskId: string }) => {
      queryClient.invalidateQueries({ queryKey: ['tasks', 'detail', taskId] });
    });

    socket.on('notification:new', () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
    };
  }, [queryClient]);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
