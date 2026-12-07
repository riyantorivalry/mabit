// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EventBoundary from './EventBoundary';
import { loadEvent } from './registration/api';
vi.mock('./registration/api', () => ({ loadEvent: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});
function mount(path = '/e/test/quiz') {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={cache}>
        <EventBoundary>
          <p>Aktivitas peserta</p>
        </EventBoundary>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
function event(status = 'live', ends_at: string | null = null) {
  return {
    id: 'event',
    slug: 'test',
    title: 'Mabit',
    description: '',
    location: '',
    starts_at: null,
    ends_at,
    capacity: 100,
    registration_open: true,
    status: status as 'live' | 'finished',
    clockOffset: 0,
  };
}
it('R09 retains the mounted draft when refreshing the event fails', async () => {
  vi.mocked(loadEvent).mockResolvedValue(event());
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <MemoryRouter initialEntries={['/e/test/game']}>
      <QueryClientProvider client={cache}>
        <EventBoundary>
          <textarea aria-label="Draf jawaban" />
        </EventBoundary>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const field = await screen.findByLabelText('Draf jawaban');
  await userEvent.setup().type(field, 'Jawaban belum dikirim');
  vi.mocked(loadEvent).mockRejectedValue(new Error('offline'));
  await act(async () => {
    await cache.invalidateQueries({ queryKey: ['event', 'test'] });
  });
  await screen.findByText(/Koneksi terputus/);
  expect(screen.getByLabelText('Draf jawaban')).toBe(field);
  expect((field as HTMLTextAreaElement).value).toBe('Jawaban belum dikirim');
});
it('unmounts active quiz exactly at the deadline without waiting for a poll', async () => {
  vi.useFakeTimers();
  vi.mocked(loadEvent).mockResolvedValue(
    event('live', new Date(Date.now() + 60000).toISOString()),
  );
  mount();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(100);
  });
  expect(screen.getByText('Aktivitas peserta')).toBeDefined();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(61000);
  });
  expect(screen.queryByText('Aktivitas peserta')).toBeNull();
  expect(screen.getByText('Acara sudah usai')).toBeDefined();
});
it('blocks activities on a finished event while allowing the ticket recovery page and keepsakes', async () => {
  vi.mocked(loadEvent).mockResolvedValue(event('finished'));
  const view = mount('/e/test/quiz');
  await screen.findByText('Acara sudah usai');
  expect(screen.queryByText('Aktivitas peserta')).toBeNull();
  view.unmount();
  const ticket = mount('/e/test/ticket');
  await screen.findByText('Acara sudah usai');
  expect(screen.getByText('Aktivitas peserta')).toBeDefined();
  ticket.unmount();
  mount('/e/test/memories');
  await screen.findByText('Acara sudah usai');
  expect(screen.getByText('Aktivitas peserta')).toBeDefined();
});
