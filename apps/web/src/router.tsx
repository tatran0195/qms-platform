// React Router v7 configuration
import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/layout/AppLayout.js';
import { AuthLayout } from './components/layout/AuthLayout.js';
import { ProtectedRoute } from './components/auth/ProtectedRoute.js';
import { ErrorBoundary } from './components/shared/ErrorBoundary.js';

export const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthLayout />,
    errorElement: <ErrorBoundary />,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import('./modules/auth/pages/LoginPage.js')).default,
        }),
      },
    ],
  },
  {
    path: '/',
    element: <ProtectedRoute><AppLayout /></ProtectedRoute>,
    errorElement: <ErrorBoundary />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('./modules/auth/pages/DashboardPage.js')).default }) },

      // Documents
      { path: 'documents', lazy: async () => ({ Component: (await import('./modules/documents/pages/DocumentListPage.js')).default }) },
      { path: 'documents/new', lazy: async () => ({ Component: (await import('./modules/documents/pages/DocumentCreatePage.js')).default }) },
      { path: 'documents/:id', lazy: async () => ({ Component: (await import('./modules/documents/pages/DocumentDetailPage.js')).default }) },

      // Projects
      { path: 'projects', lazy: async () => ({ Component: (await import('./modules/projects/pages/ProjectListPage.js')).default }) },
      { path: 'projects/:id', lazy: async () => ({ Component: (await import('./modules/projects/pages/ProjectDetailPage.js')).default }) },

      // Tasks
      { path: 'tasks', lazy: async () => ({ Component: (await import('./modules/tasks/pages/TaskListPage.js')).default }) },
      { path: 'tasks/:id', lazy: async () => ({ Component: (await import('./modules/tasks/pages/TaskDetailPage.js')).default }) },

      // Quality — CAPAs and NCRs
      { path: 'quality/capas', lazy: async () => ({ Component: (await import('./modules/quality/pages/CAPAListPage.js')).default }) },
      { path: 'quality/capas/:id', lazy: async () => ({ Component: (await import('./modules/quality/pages/CAPADetailPage.js')).default }) },

      // Training
      { path: 'training', lazy: async () => ({ Component: (await import('./modules/training/pages/TrainingListPage.js')).default }) },

      // Knowledge Base
      { path: 'kb', lazy: async () => ({ Component: (await import('./modules/knowledge/pages/KBHomePage.js')).default }) },

      // Audit Trail
      { path: 'audit-log', lazy: async () => ({ Component: (await import('./modules/audit-trail/pages/AuditLogPage.js')).default }) },
    ],
  },
  // 404 catch-all — must be last
  {
    path: '*',
    lazy: async () => ({ Component: (await import('./modules/errors/pages/NotFoundPage.js')).default }),
  },
]);
