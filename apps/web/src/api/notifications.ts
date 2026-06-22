// Notifications API — via Hono RPC client
import { client } from './client.js';

export const notificationsApi = {
  list: async (filters?: { isRead?: boolean; type?: string; page?: number; pageSize?: number }) => {
    const res = await client.api.v1.notifications.$get({ query: filters as any });
    return res.json();
  },

  getUnreadCount: async () => {
    const res = await client.api.v1.notifications['unread-count'].$get();
    return res.json();
  },

  markRead: async (id: string) => {
    const res = await client.api.v1.notifications[':id'].read.$patch({ param: { id } });
    return res.json();
  },

  markAllRead: async () => {
    const res = await client.api.v1.notifications['mark-all-read'].$post();
    return res.json();
  },

  delete: async (id: string) => {
    const res = await client.api.v1.notifications[':id'].$delete({ param: { id } });
    return res.json();
  },
};
