// Audit Log hooks — React Query
import { useQuery } from '@tanstack/react-query';
import { auditLogApi } from '../api/auditLog.js';

export function useAuditLog(filters?: { entityType?: string; entityId?: string; action?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ['audit-log', filters],
    queryFn: () => auditLogApi.list(filters),
  });
}
