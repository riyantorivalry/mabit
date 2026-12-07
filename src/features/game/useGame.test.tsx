// @vitest-environment jsdom
import React from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, it, expect, vi } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useGame } from './useGame';
import { command, loadGame } from './api';
import { testSnapshot, testAssignment } from './game.fixtures';
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  command: vi.fn(),
  loadGame: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it('reuses the same request ID after a failed transport and never grants optimistic points', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  vi.mocked(loadGame).mockResolvedValue(testSnapshot);
  vi.mocked(command)
    .mockRejectedValueOnce(new Error('Network failed'))
    .mockResolvedValueOnce();
  function Harness() {
    const { query, mutation, notice } = useGame(
      {} as SupabaseClient,
      'event',
      'user',
      false,
    );
    return (
      <>
        <p>Skor: {query.data?.total ?? 'loading'}</p>
        <button
          disabled={mutation.isPending}
          onClick={() =>
            mutation.mutate({
              action: 'submit',
              version: 3,
              payload: {
                assignmentId: testAssignment.id,
                answer: { text: 'Jawaban' },
              },
            })
          }
        >
          Kirim
        </button>
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        {notice && <p role="status">{notice}</p>}
      </>
    );
  }
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
  await screen.findByText('Skor: 0');
  await user.click(screen.getByRole('button', { name: 'Kirim' }));
  await screen.findByRole('alert');
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByText('Skor: 0')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Kirim' }));
  await screen.findByRole('status');
  await waitFor(() => expect(command).toHaveBeenCalledTimes(2));
  expect(vi.mocked(command).mock.calls[0][3]).toBe(
    vi.mocked(command).mock.calls[1][3],
  );
  expect(screen.getByText('Skor: 0')).toBeTruthy();
  client.clear();
});
