// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CheckInGate from './CheckInGate';
import { myParticipant } from './registration/api';
vi.mock('./registration/api', () => ({ myParticipant: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('keeps activities unmounted before check-in and unlocks after checking again', async () => {
  vi.mocked(myParticipant).mockResolvedValue({
    id: 'participant',
    nickname: 'Ahmad',
    status: 'registered',
    team: null,
  });
  const activity = vi.fn(() => <p>Isi kuis dan foto</p>);
  function Activity() {
    return activity();
  }
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <CheckInGate eventId="event" userId="user">
          <Activity />
        </CheckInGate>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Check-in dulu, yuk!');
  expect(activity).not.toHaveBeenCalled();
  expect(
    screen.getByRole('link', { name: 'Buka tiketmu' }).getAttribute('href'),
  ).toContain('/ticket');
  vi.mocked(myParticipant).mockResolvedValue({
    id: 'participant',
    nickname: 'Ahmad',
    status: 'checked_in',
    team: null,
  });
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Sudah check-in? Cek lagi' }));
  await screen.findByText('Isi kuis dan foto');
});

it('does not unlock activities if the check-in lookup fails', async () => {
  vi.mocked(myParticipant).mockRejectedValue(
    new Error('Tiket belum bisa dimuat.'),
  );
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <CheckInGate eventId="event" userId="user">
          <p>Aktivitas rahasia</p>
        </CheckInGate>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('alert');
  expect(screen.queryByText('Aktivitas rahasia')).toBeNull();
});
it('allows an inactive attendee to read memories while keeping activities gated', async () => {
  vi.mocked(myParticipant).mockResolvedValue({
    id: 'participant',
    nickname: 'Ahmad',
    status: 'inactive',
    checked_in_at: new Date().toISOString(),
    team: null,
  });
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const view = render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <CheckInGate eventId="event" userId="user" allowPastAttendance>
          <p>Kenangan pribadi</p>
        </CheckInGate>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Kenangan pribadi');
  view.rerender(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <CheckInGate eventId="event" userId="user">
          <p>Kuis baru</p>
        </CheckInGate>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  await screen.findByText('Check-in dulu, yuk!');
  expect(screen.queryByText('Kuis baru')).toBeNull();
});
