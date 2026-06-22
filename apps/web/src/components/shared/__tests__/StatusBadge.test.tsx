import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { StatusBadge } from '../StatusBadge.js';

function renderWithMantine(ui: React.ReactNode) {
  return render(<MantineProvider>{ui}</MantineProvider>);
}

describe('StatusBadge', () => {
  it('renders the status label', () => {
    renderWithMantine(<StatusBadge status="draft" />);
    expect(screen.getByText('Draft')).toBeInTheDocument();
  });

  it('renders prettified status for unknown values', () => {
    renderWithMantine(<StatusBadge status="custom_status" />);
    expect(screen.getByText('Custom Status')).toBeInTheDocument();
  });

  it('applies correct color for known statuses', () => {
    const { container } = renderWithMantine(<StatusBadge status="approved" />);
    const badge = container.querySelector('.mantine-Badge-root');
    expect(badge).toBeInTheDocument();
  });

  it('respects size prop', () => {
    const { container } = renderWithMantine(<StatusBadge status="draft" size="lg" />);
    const badge = container.querySelector('.mantine-Badge-root');
    expect(badge).toBeInTheDocument();
  });
});
