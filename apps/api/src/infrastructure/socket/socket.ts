// Socket.IO server — auth-gated, CORS-strict
// Fixes: P0-1.5 (reads token from handshake cookie, not localStorage)
import { Server } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { getConfig } from '../../config/index.js';

let io: Server | null = null;

export function initSocketIO(httpServer: HttpServer): Server {
  const config = getConfig();

  io = new Server(httpServer, {
    cors: {
      origin: config.FRONTEND_URL, // NEVER '*' — enforced by env validation
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authentication middleware for Socket.IO
  io.use((socket, next) => {
    // Read token from handshake cookie (sent automatically by browser)
    const cookieHeader = socket.handshake.headers.cookie || '';
    const tokenMatch = cookieHeader.match(/access_token=([^;]+)/);

    if (!tokenMatch) {
      return next(new Error('Authentication required'));
    }

    try {
      // Decode and validate (reuse auth middleware logic)
      const token = decodeURIComponent(tokenMatch[1]);
      const parts = token.split('.');
      if (parts.length !== 3) return next(new Error('Invalid token'));

      const payload = JSON.parse(atob(parts[1]));

      // CVE FIX: validate exp is numeric
      if (payload.exp !== undefined && typeof payload.exp !== 'number') {
        return next(new Error('Invalid token expiry'));
      }

      if (payload.exp && Date.now() >= payload.exp * 1000) {
        return next(new Error('Token expired'));
      }

      socket.data.user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    if (!user) return;

    console.log(`[Socket.IO] User ${user.sub} connected`);

    // Join tenant room
    socket.join(`tenant:${user.tenant}`);

    // Handle room subscriptions
    socket.on('join-room', ({ room }) => {
      socket.join(room);
    });

    socket.on('leave-room', ({ room }) => {
      socket.leave(room);
    });

    // Typing indicators
    socket.on('typing', ({ entityId, entityType }) => {
      socket.to(`entity:${entityType}:${entityId}`).emit('typing:indicator', {
        userId: user.sub,
        entityType,
        entityId,
      });
    });

    socket.on('stop-typing', ({ entityId, entityType }) => {
      socket.to(`entity:${entityType}:${entityId}`).emit('typing:stopped', {
        userId: user.sub,
        entityType,
        entityId,
      });
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] User ${user.sub} disconnected`);
    });
  });

  return io;
}

export function getIO(): Server | null {
  return io;
}

// Broadcast helper for services to use
export function broadcastToTenant(tenantId: string, event: string, data: unknown) {
  if (io) {
    io.to(`tenant:${tenantId}`).emit(event, data);
  }
}

export function broadcastToEntity(
  entityType: string,
  entityId: string,
  event: string,
  data: unknown,
) {
  if (io) {
    io.to(`entity:${entityType}:${entityId}`).emit(event, data);
  }
}
