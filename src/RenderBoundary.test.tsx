// @vitest-environment jsdom
import React from 'react';
import { it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import RenderBoundary from './RenderBoundary';
it('shows a recovery action after a render or lazy import failure', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  function Failed(): React.ReactNode {
    throw new Error('Synthetic failed lazy import');
  }
  try {
    render(
      <RenderBoundary>
        <Failed />
      </RenderBoundary>,
    );
    expect(
      screen.getByRole('button', { name: 'Muat ulang halaman' }),
    ).toBeDefined();
  } finally {
    cleanup();
    log.mockRestore();
  }
});
