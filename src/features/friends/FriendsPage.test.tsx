// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FriendsPanel } from './FriendsPage';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));
vi.mock('../staff/api', () => ({ staffClient: { rpc } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const data = {
  code: 'ABC123',
  canSubmit: true,
  blockReason: null,
  rankingState: 'live',
  count: 0,
  leaderboard: [],
  entries: [],
};
function mount(staff = false) {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <FriendsPanel eventId="event" userId="user" staff={staff} />
    </QueryClientProvider>,
  );
}
it('submits a consensual acquaintance with hobbies, likes, and dislikes', async () => {
  rpc.mockImplementation(async (name: string) => ({
    data: name === 'get_friend_snapshot' ? data : null,
    error: null,
  }));
  mount();
  const user = userEvent.setup();
  await screen.findByText('K-ABC123');
  expect(screen.queryByLabelText('Kode kenalan teman')).toBeNull();
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  await user.click(screen.getByRole('button', { name: 'Catat kenalan' }));
  expect(
    screen.getByRole('dialog', { name: 'Siapa yang baru kamu kenal?' }),
  ).toBeTruthy();
  for (const [label, value] of [
    ['Kode kenalan teman', 'K-DEF456'],
    ['Nama panggilan teman', 'Budi'],
    ['Asal kota / komunitas', 'Bekasi'],
    ['Hobi temanmu', 'Membaca'],
    ['Hal yang disukai', 'Buku'],
    ['Hal yang tidak disukai', 'Berisik'],
  ])
    await user.type(screen.getByLabelText(label), value);
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Simpan kenalan' }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith('add_acquaintance', {
      p_event: 'event',
      p_payload: {
        code: 'K-DEF456',
        nickname: 'Budi',
        origin: 'Bekasi',
        hobby: 'Membaca',
        likes: 'Buku',
        dislikes: 'Berisik',
        met: true,
      },
    }),
  );
  await screen.findByText(/Kenalan sudah dicatat/);
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('explains throttling without blaming quiz loading and retains the acquaintance draft', async () => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  rpc.mockImplementation(async (name: string) => ({
    data: name === 'get_friend_snapshot' ? data : null,
    error: name === 'add_acquaintance' ? { message: 'RATE_LIMITED' } : null,
  }));
  mount();
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Catat kenalan' }),
  );
  for (const [label, value] of [
    ['Kode kenalan teman', 'K-DEF456'],
    ['Nama panggilan teman', 'Budi'],
    ['Asal kota / komunitas', 'Bekasi'],
    ['Hobi temanmu', 'Membaca'],
    ['Hal yang disukai', 'Buku'],
    ['Hal yang tidak disukai', 'Berisik'],
  ])
    await user.type(screen.getByLabelText(label), value);
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Simpan kenalan' }));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Batas percobaan sementara tercapai');
  expect(alert.textContent).not.toMatch(/Kuis|internet/i);
  expect(
    (screen.getByLabelText('Nama panggilan teman') as HTMLInputElement).value,
  ).toBe('Budi');
  expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
});

it('shows the staff leaderboard without exposing private notes or form', async () => {
  rpc.mockResolvedValue({
    data: {
      ...data,
      leaderboard: [{ rank: 1, nickname: 'Ahmad', count: 12 }],
      entries: [
        { id: 'secret', nickname: 'PRIVATE NOTE', hobby: 'PRIVATE HOBBY' },
      ],
    },
    error: null,
  });
  mount(true);
  await screen.findByText('1. Ahmad');
  expect(screen.queryByText('PRIVATE NOTE')).toBeNull();
  expect(screen.queryByText('PRIVATE HOBBY')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Catat kenalan' })).toBeNull();
});
