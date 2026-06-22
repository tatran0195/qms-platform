// ErrorBoundary — catches React render crashes and shows a recovery UI
// Prevents the entire app from going blank on a runtime error
import { Component, type ReactNode, type ErrorInfo } from 'react';
import { Container, Title, Text, Stack, Group, Button, Paper } from '@mantine/core';
import { AlertIcon, RefreshIcon, BackIcon } from '@qms/icons';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to console in dev; in production this would go to an error tracking service
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Container size={520} py="xl">
          <Paper p="xl" withBorder>
            <Stack align="center" gap="md">
              <AlertIcon size={48} color="var(--mantine-color-red-6)" />
              <Title order={3} ta="center">Something went wrong</Title>
              <Text c="dimmed" ta="center" size="sm">
                An unexpected error occurred. This has been logged for investigation.
              </Text>
              {this.state.error && (
                <Paper p="xs" bg="gray.0" withBorder style={{ width: '100%', overflow: 'auto' }}>
                  <Text size="xs" ff="monospace" c="red.7">
                    {this.state.error.message}
                  </Text>
                </Paper>
              )}
              <Group gap="sm">
                <Button variant="default" onClick={this.handleRetry} leftSection={<BackIcon size={16} />}>
                  Try Again
                </Button>
                <Button onClick={this.handleReload} leftSection={<RefreshIcon size={16} />}>
                  Reload App
                </Button>
              </Group>
            </Stack>
          </Paper>
        </Container>
      );
    }

    return this.props.children;
  }
}
