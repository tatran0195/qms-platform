# 07 — Frontend Architecture

## 7.1 Overview

The frontend is built with **React 19**, **Mantine v9**, **React Query**, and **React Router v7**. It follows a **feature-module architecture** aligned with bounded contexts from the DDD design.

> ⚠️ **Required version pin**: React must be `^19.2.0` or later — this is a hard peer-dependency requirement of Mantine v9 (released 2026-03-31), not an optional upgrade. React Router should stay on the `^7.18.0` line rather than the newly-released v8; see [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.3–17.4.

## 7.2 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         BROWSER CLIENT                              │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    React Router v7                          │    │
│  │                                                             │    │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │    │
│  │  │ /auth   │ │/dashboard│ │/projects│ │/quality │  ...      │    │
│  │  │         │ │         │ │         │ │         │          │    │
│  │  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘          │    │
│  └───────┼───────────┼───────────┼───────────┼───────────────┘    │
│          │           │           │           │                    │
│  ┌───────▼───────────▼───────────▼───────────▼───────────────┐    │
│  │                    Module Pages                           │    │
│  │  (Each module: components, hooks, pages, types)           │    │
│  └───────┬───────────┬───────────┬───────────┬───────────────┘    │
│          │           │           │           │                    │
│  ┌───────▼───────────▼───────────▼───────────▼───────────────┐    │
│  │                  Shared Components                        │    │
│  │  (common, layout, data-table, workflow, forms)            │    │
│  └───────┬───────────┬───────────┬───────────┬───────────────┘    │
│          │           │           │           │                    │
│  ┌───────▼───────────▼───────────▼───────────▼───────────────┐    │
│  │                   React Query Layer                       │    │
│  │  (query hooks, mutation hooks, prefetchers, cache config) │    │
│  └───────┬───────────┬───────────┬───────────┬───────────────┘    │
│          │           │           │           │                    │
│  ┌───────▼───────────▼───────────▼───────────▼───────────────┐    │
│  │                      API Client                           │    │
│  │  (Hono RPC types, fetch wrappers, interceptors)           │    │
│  └───────┬───────────┬───────────┬───────────┬───────────────┘    │
│          │           │           │           │                    │
│  ┌───────▼───────────▼───────────▼───────────▼───────────────┐    │
│  │                    Socket.IO Client                       │    │
│  │  (real-time events, notification handler, typing)         │    │
│  └───────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────┘
```

## 7.3 State Management Strategy

### Client State vs Server State

| State Type | Technology | Scope |
|-----------|------------|-------|
| Server State | React Query | Global (query cache) |
| UI State | React `useState`/`useReducer` | Local to component |
| Auth State | Context + localStorage | Global |
| Form State | React Hook Form + Zod | Local to form |
| Socket State | Context (SocketProvider) | Global |
| Workflow State | React Query (polling + socket) | Global |

### React Query Configuration

```typescript
// query/queryClient.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,     // 5 minutes
      gcTime: 1000 * 60 * 30,       // 30 minutes (formerly cacheTime)
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

## 7.4 Theme & UI System (Mantine v9)

```typescript
// styles/theme.ts
import { createTheme, MantineProvider } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: 7,
  fontFamily: 'Inter, system-ui, sans-serif',
  fontFamilyMonospace: 'Fira Code, monospace',
  headings: { fontFamily: 'Inter, system-ui, sans-serif' },
  colors: {
    brand: [
      /* 10-shade palette */
    ],
    status: {
      draft: '#868e96',
      in_review: '#1c7ed6',
      approved: '#2f9e44',
      rejected: '#e03131',
      published: '#0ca678',
    },
  },
  components: {
    Badge: {
      defaultProps: {
        radius: 'sm',
        size: 'sm',
      },
    },
    Button: {
      defaultProps: {
        radius: 'md',
      },
    },
  },
});
```

## 7.5 Routing Configuration

```typescript
// router.tsx
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AuthLayout } from './components/layout/AuthLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PermissionGuard } from './components/auth/PermissionGuard';

export const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthLayout />,
    children: [
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      
      // Document Management
      { path: 'documents', element: <DocumentListPage /> },
      { path: 'documents/new', element: <DocumentCreatePage /> },
      { path: 'documents/:id', element: <DocumentDetailPage /> },
      { path: 'documents/:id/edit', element: <DocumentEditPage /> },
      { path: 'documents/:id/versions', element: <DocumentVersionsPage /> },
      { path: 'documents/categories', element: <DocumentCategoriesPage /> },
      
      // Project Management
      { path: 'projects', element: <ProjectListPage /> },
      { path: 'projects/new', element: <ProjectCreatePage /> },
      { path: 'projects/:id', element: <ProjectDetailPage /> },
      { path: 'projects/:id/tasks', element: <ProjectTasksPage /> },
      { path: 'projects/:id/milestones', element: <ProjectMilestonesPage /> },
      
      // Task Management
      { path: 'tasks', element: <TaskListPage /> },
      { path: 'tasks/my', element: <MyTasksPage /> },
      { path: 'tasks/:id', element: <TaskDetailPage /> },
      { path: 'tasks/board', element: <TaskBoardPage /> },
      
      // Quality Management
      { path: 'quality/capas', element: <CAPAListPage /> },
      { path: 'quality/capas/new', element: <CAPACreatePage /> },
      { path: 'quality/capas/:id', element: <CAPADetailPage /> },
      { path: 'quality/ncrs', element: <NCRListPage /> },
      { path: 'quality/ncrs/new', element: <NCRCreatePage /> },
      { path: 'quality/ncrs/:id', element: <NCRDetailPage /> },
      
      // Audit Management
      { path: 'audits', element: <AuditListPage /> },
      { path: 'audits/new', element: <AuditCreatePage /> },
      { path: 'audits/:id', element: <AuditDetailPage /> },
      { path: 'audits/:id/checklist', element: <AuditChecklistPage /> },
      
      // Training & Competency
      { path: 'training/programs', element: <TrainingProgramListPage /> },
      { path: 'training/records', element: <TrainingRecordsPage /> },
      { path: 'training/competencies', element: <CompetencyMatrixPage /> },
      { path: 'training/my-training', element: <MyTrainingPage /> },
      
      // Knowledge Base
      { path: 'kb', element: <KBHomePage /> },
      { path: 'kb/:category/:slug', element: <KBArticlePage /> },
      { path: 'kb/search', element: <KBSearchPage /> },
      
      // Workflow Designer
      { path: 'workflows', element: <WorkflowListPage /> },
      { path: 'workflows/designer', element: <WorkflowDesignerPage /> },
      
      // Audit Trail
      { path: 'audit-log', element: <AuditLogPage /> },
      
      // Administration
      { 
        path: 'admin', 
        element: (
          <PermissionGuard requiredPermission="admin:manage">
            <AdminLayout />
          </PermissionGuard>
        ),
        children: [
          { path: 'users', element: <UserManagementPage /> },
          { path: 'roles', element: <RoleManagementPage /> },
          { path: 'tenants', element: <TenantManagementPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
]);
```

## 7.6 Feature Module Structure

Each module follows this pattern:

```
src/modules/documents/
├── components/
│   ├── DocumentList.tsx
│   ├── DocumentCard.tsx
│   ├── DocumentDetail.tsx
│   ├── DocumentEditor.tsx
│   ├── DocumentVersionTable.tsx
│   ├── ApprovalDialog.tsx
│   └── DocumentActions.tsx
├── hooks/
│   ├── useDocuments.ts          # React Query hooks for CRUD
│   ├── useDocumentVersions.ts
│   ├── useDocumentApproval.ts
│   └── useDocumentCategories.ts
├── pages/
│   ├── DocumentListPage.tsx
│   ├── DocumentCreatePage.tsx
│   ├── DocumentDetailPage.tsx
│   ├── DocumentEditPage.tsx
│   └── DocumentVersionsPage.tsx
├── validators/
│   └── documentSchema.ts        # Zod validation schemas
└── index.ts                     # Public barrel exports
```

### Example: useDocuments Hook

```typescript
// modules/documents/hooks/useDocuments.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentsApi } from '../../api/documents';

const DOCUMENT_KEYS = {
  all: ['documents'] as const,
  lists: () => [...DOCUMENT_KEYS.all, 'list'] as const,
  list: (filters: any) => [...DOCUMENT_KEYS.lists(), filters] as const,
  details: () => [...DOCUMENT_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...DOCUMENT_KEYS.details(), id] as const,
  versions: (id: string) => [...DOCUMENT_KEYS.all, 'versions', id] as const,
};

export function useDocuments(filters?: DocumentFilters) {
  return useQuery({
    queryKey: DOCUMENT_KEYS.list(filters),
    queryFn: () => documentsApi.list(filters),
    staleTime: 1000 * 60 * 2,
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: DOCUMENT_KEYS.detail(id),
    queryFn: () => documentsApi.getById(id),
    enabled: !!id,
  });
}

export function useCreateDocument() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: documentsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_KEYS.lists() });
    },
  });
}

export function useSubmitForReview() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: documentsApi.submitForReview,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: DOCUMENT_KEYS.detail(id) });
    },
  });
}
```

## 7.7 Shared Components

### Data Table

```typescript
// components/data/DataTable.tsx
import { Table, Pagination, LoadingOverlay } from '@mantine/core';
import { useSearchParams } from 'react-router-dom';

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  loading: boolean;
  total: number;
  pageSize: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  filters?: FilterConfig[];
  actions?: RowAction<T>[];
  emptyState?: React.ReactNode;
}

export function DataTable<T>({ columns, data, loading, total, ... }: DataTableProps<T>) {
  // Implementation with sorting, filtering, pagination
}
```

### Workflow Stepper

```typescript
// components/workflow/WorkflowStepper.tsx
import { Stepper, Badge, Group, Text } from '@mantine/core';

interface WorkflowStepperProps {
  states: WorkflowState[];
  currentState: string;
  transitions: WorkflowTransition[];
  onTransition: (transitionId: string) => void;
}

export function WorkflowStepper({ states, currentState, transitions }: WorkflowStepperProps) {
  // Visual representation of workflow progress
}
```

## 7.8 API Client (Hono RPC Style)

```typescript
// api/client.ts
import { hc } from 'hono/client';
import type { AppType } from '../../../apps/api/src/app';

const HONO_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const client = hc<AppType>(HONO_API_URL, {
  init: {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  },
});

// Interceptor for auth token
const getAuthHeaders = () => {
  const token = localStorage.getItem('auth_token');
  const tenant = localStorage.getItem('current_tenant');
  return {
    Authorization: token ? `Bearer ${token}` : undefined,
    'X-Tenant-ID': tenant,
  };
};
```

```typescript
// api/documents.ts
import { client, getAuthHeaders } from './client';

export const documentsApi = {
  list: async (filters?: DocumentFilters) => {
    const res = await client.api.v1.documents.$get(
      { query: filters },
      { headers: getAuthHeaders() }
    );
    return res.json();
  },

  getById: async (id: string) => {
    const res = await client.api.v1.documents[':id'].$get(
      { param: { id } },
      { headers: getAuthHeaders() }
    );
    return res.json();
  },

  create: async (data: CreateDocumentInput) => {
    const res = await client.api.v1.documents.$post(
      { json: data },
      { headers: getAuthHeaders() }
    );
    return res.json();
  },

  update: async (id: string, data: UpdateDocumentInput) => {
    const res = await client.api.v1.documents[':id'].$patch(
      { param: { id }, json: data },
      { headers: getAuthHeaders() }
    );
    return res.json();
  },

  submitForReview: async (id: string) => {
    const res = await client.api.v1.documents[':id'].submit.$post(
      { param: { id } },
      { headers: getAuthHeaders() }
    );
    return res.json();
  },
};
```

## 7.9 Socket.IO Integration

> ⚠️ **Required version pin**: `socket.io-client` must match the patched server version (4.8.3+) — see [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.6 (CVE-2026-33151). Mismatched client/server major-minor versions can also cause protocol incompatibilities per Socket.IO's compatibility table.

```typescript
// hooks/useSocket.ts
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  notifications: Notification[];
}

export function useSocket(): SocketContextValue {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    
    const socket = io(import.meta.env.VITE_API_URL, {
      auth: { token },
      transports: ['websocket'],
    });
    
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    
    // Notification events
    socket.on('notification:new', (notification: Notification) => {
      setNotifications(prev => [notification, ...prev]);
    });
    
    // Document events
    socket.on('document:updated', ({ documentId, version, updatedBy }) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ['documents', 'detail', documentId] });
    });
    
    socketRef.current = socket;
    
    return () => {
      socket.disconnect();
    };
  }, []);
  
  return { socket: socketRef.current, isConnected, notifications };
}
```

## 7.10 App Entry Point

```typescript
// main.tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { AuthProvider } from './hooks/useAuth';
import { SocketProvider } from './hooks/useSocket';
import { router } from './router';
import { queryClient } from './query/queryClient';
import { theme } from './styles/theme';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MantineProvider theme={theme}>
      <Notifications />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SocketProvider>
            <RouterProvider router={router} />
          </SocketProvider>
        </AuthProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </MantineProvider>
  </React.StrictMode>,
);
```

## 7.11 Key UI Patterns

### Status Badge Mapping

```typescript
const STATUS_CONFIG = {
  document: {
    draft: { color: 'gray', label: 'Draft' },
    in_review: { color: 'blue', label: 'In Review' },
    pending_approval: { color: 'yellow', label: 'Pending Approval' },
    approved: { color: 'green', label: 'Approved' },
    rejected: { color: 'red', label: 'Rejected' },
    published: { color: 'teal', label: 'Published' },
    archived: { color: 'dark', label: 'Archived' },
    obsolete: { color: 'gray', label: 'Obsolete' },
  },
  project: {
    planning: { color: 'gray', label: 'Planning' },
    active: { color: 'blue', label: 'Active' },
    on_hold: { color: 'yellow', label: 'On Hold' },
    completed: { color: 'green', label: 'Completed' },
    cancelled: { color: 'red', label: 'Cancelled' },
  },
  // ... etc
};
```

### Filter Builder Pattern

```typescript
interface FilterConfig {
  key: string;
  label: string;
  type: 'text' | 'select' | 'date' | 'multiselect' | 'number';
  options?: { value: string; label: string }[];
  defaultValue?: any;
}

// Used in all list pages for consistent filtering
```
