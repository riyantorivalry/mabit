// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryContent } from './MemoryPage';
import { loadMemory, type Book } from './api';
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  loadMemory: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const fixture: Book = {
  unlocked: false,
  settings: {
    version: 0,
    intro: 'Makasih sudah ikut.',
    activities: 'Belajar bersama.',
    meaning: 'Saling menjaga.',
  },
  identity: null,
  photos: [],
  friends: [],
  teams: [],
  participants: [],
};
function mount(data: Book) {
  vi.mocked(loadMemory).mockResolvedValue(data);
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={cache}>
      <MemoryContent eventId="event" userId="user" />
    </QueryClientProvider>,
  );
}
it('offers gallery files and native selfie capture, switching to rear camera for group photos', async () => {
  mount({ ...fixture, photoContext: { teamId: 'team', canUploadGroup: true } });
  await screen.findByText('Siapkan foto untuk bukumu');
  expect(
    screen.getByLabelText('Pilih foto').getAttribute('capture'),
  ).toBeNull();
  fireEvent.click(screen.getByLabelText('Foto langsung'));
  expect(screen.getByLabelText('Ambil selfie').getAttribute('capture')).toBe(
    'user',
  );
  fireEvent.change(screen.getByLabelText('Jenis foto'), {
    target: { value: 'group' },
  });
  expect(
    screen.getByLabelText('Ambil foto langsung').getAttribute('capture'),
  ).toBe('environment');
});
it('allows preparing photos but withholds the book and PDF until the finale', async () => {
  mount(fixture);
  await screen.findByText(/Buku lengkap dibuka setelah/);
  expect(screen.queryByRole('button', { name: 'Simpan PDF' })).toBeNull();
  expect(screen.getByText('Siapkan foto untuk bukumu')).toBeTruthy();
});
it('shows final ranks and narratives and opens the PDF print flow', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  mount({
    ...fixture,
    unlocked: true,
    identity: {
      name: 'Ahmad',
      nickname: 'Mad',
      eventTitle: 'Mabit',
      date: null,
      teamName: 'Salman',
      quizRank: 2,
      quizScore: 100,
      friendRank: 1,
      friendCount: 5,
      teamRank: 3,
      teamScore: 90,
    },
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Simpan PDF' }));
  await waitFor(() => expect(print).toHaveBeenCalledOnce());
  expect(screen.getByText('#2')).toBeTruthy();
  expect(screen.getByText('Saling menjaga.')).toBeTruthy();
  expect(screen.getByText('Ahmad')).toBeTruthy();
});
