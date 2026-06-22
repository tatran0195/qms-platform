import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { LoadingOverlay } from '@mantine/core';
import { AuthProvider } from './hooks/useAuth.js';
import { SocketProvider } from './hooks/useSocket.js';
import { RealtimeBridge } from './hooks/useRealtime.jsx';
import { router } from './router.js';
import { queryClient } from './query/queryClient.js';
import { theme } from './styles/theme.js';
import './i18n/index.js';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/dropzone/styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="light">
      <Notifications position="top-right" />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SocketProvider>
            <RealtimeBridge />
            <NuqsAdapter>
              <Suspense fallback={<LoadingOverlay visible />}>
                <RouterProvider router={router} />
              </Suspense>
            </NuqsAdapter>
          </SocketProvider>
        </AuthProvider>
        <ReactQueryDevtools initialIsOpen={false} />
      </QueryClientProvider>
    </MantineProvider>
  </React.StrictMode>,
);
