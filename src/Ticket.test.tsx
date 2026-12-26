// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import {
  loadEvent,
  myParticipant,
  recover,
  reissue,
} from './features/registration/api';
vi.mock('./features/registration/api', () => ({
  loadEvent: vi.fn(async () => ({
    id: 'event',
    slug: 'test',
    title: 'Mabit',
    starts_at: null,
    ends_at: null,
    registration_open: true,
  })),
  myParticipant: vi.fn(),
  register: vi.fn(),
  recover: vi.fn(),
  reissue: vi.fn(),
}));
vi.mock('./lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(async () => ({
      data: {
        path: 'quiz',
        title: 'Waktunya kuis',
        description: 'Coba satu soal.',
        action: 'Buka kuis santai',
      },
      error: null,
    })),
  },
}));
vi.mock('./features/memory/ProfilePhoto', () => ({
  default: () => <p>Foto profil aktif</p>,
}));
vi.mock('./features/memory/MissionPhotos', () => ({
  default: () => <p>Unggah foto aktif</p>,
}));
vi.mock('./features/quiz/RequiredQuizNotice', () => ({ default: () => null }));
vi.mock('./features/PushSettings', () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it('shows the invitation first and opens the form only after the participant clicks', async () => {
  vi.mocked(myParticipant).mockResolvedValue(null);
  const cache = new QueryClient();
  render(
    <MemoryRouter initialEntries={['/e/test']}>
      <QueryClientProvider client={cache}>
        <App />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const open = await screen.findByRole(
    'button',
    { name: 'Daftar mabit' },
    { timeout: 4000 },
  );
  expect(
    screen.getByText('Jadwal lengkap menyusul dari panitia.'),
  ).toBeDefined();
  expect(screen.queryByLabelText(/Nama lengkap/)).toBeNull();
  await userEvent.setup().click(open);
  expect(screen.getByLabelText(/Nama lengkap/)).toBeDefined();
  expect(document.activeElement?.id).toBe('registrasi');
});
for (const status of ['registered', 'checked_in']) {
  it(`shows ticket activities only after check-in: ${status}`, async () => {
    vi.mocked(myParticipant).mockResolvedValue({
      id: 'participant',
      nickname: 'Ahmad',
      status,
      team: null,
    });
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    render(
      <MemoryRouter initialEntries={['/e/test/ticket']}>
        <QueryClientProvider client={cache}>
          <App />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await screen.findByText(
      status === 'checked_in'
        ? 'Selamat datang, Ahmad!'
        : 'Sampai bertemu di Mabit, Ahmad!',
      {},
      { timeout: 4000 },
    );
    expect(
      screen.getByText('Jadwal lengkap menyusul dari panitia.'),
    ).toBeDefined();
    if (status === 'checked_in') await screen.findByText('Waktunya kuis');
    for (const name of [
      'Main kuis pribadi',
      'Tantangan Kenalan',
      'Kuis wajib',
    ]) {
      expect(!!screen.queryByRole('link', { name })).toBe(
        status === 'checked_in',
      );
    }
    expect(document.querySelectorAll('a[href="/e/test/quiz"]')).toHaveLength(
      status === 'checked_in' ? 1 : 0,
    );
    expect(screen.queryByRole('link', { name: 'Misi kelompok' })).toBeNull();
    expect(screen.queryByText('Foto profil dan kelompok')).toBeNull();
    expect(screen.queryByText('Tentang acara')).toBeNull();
    expect(!!screen.queryByText('Foto profil aktif')).toBe(
      status === 'checked_in',
    );
    expect(!!screen.queryByText('Unggah foto aktif')).toBe(
      status === 'checked_in',
    );
  });
}

it('keeps newly reissued credentials visible when checked-in attendance finishes refreshing', async () => {
  const attendee = {
    id: 'participant',
    nickname: 'Ahmad',
    status: 'checked_in',
    team: null,
  };
  let finishRefresh: (() => void) | undefined;
  vi.mocked(myParticipant)
    .mockResolvedValueOnce(attendee)
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finishRefresh = () => resolve(attendee);
        }),
    );
  vi.mocked(reissue).mockResolvedValue({
    participantId: 'participant',
    ticketToken: 'a'.repeat(64),
    recoveryCode: 'ABCDEFGH',
  });
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <MemoryRouter initialEntries={['/e/test/ticket']}>
      <QueryClientProvider client={cache}>
        <App />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await screen.findByText('Selamat datang, Ahmad!');
  await user.click(screen.getByText('Tiket dan kode peserta'));
  await user.click(screen.getByRole('button', { name: 'Buat tiket baru' }));
  await screen.findByText('ABCD-EFGH');
  await waitFor(() => expect(finishRefresh).toBeTypeOf('function'));
  finishRefresh!();
  await waitFor(() =>
    expect(cache.getQueryData(['my-participant', 'event'])).toMatchObject({
      status: 'checked_in',
    }),
  );
  expect(
    (document.querySelector('.ticket-credentials') as HTMLDetailsElement).open,
  ).toBe(true);
  expect(
    screen.getByRole('button', { name: /Simpan tiket & kode peserta/ }),
  ).toBeTruthy();
  cache.clear();
});

it('puts recovery first after the event and preserves the chosen keepsake', async () => {
  const activeEvent = await loadEvent('test');
  vi.mocked(loadEvent).mockResolvedValue({
    ...activeEvent!,
    status: 'finished',
  });
  vi.mocked(myParticipant).mockResolvedValue(null);
  vi.mocked(recover).mockResolvedValue({
    participantId: 'participant',
    ticketToken: 'ticket',
    recoveryCode: 'WXYZ5678',
  });
  const cache = new QueryClient();
  render(
    <MemoryRouter initialEntries={['/e/test/ticket?returnTo=capsule']}>
      <QueryClientProvider client={cache}>
        <App />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const code = await screen.findByLabelText(
    'Kode peserta',
    {},
    { timeout: 4000 },
  );
  expect(
    screen.queryByRole('heading', { name: 'Acara sudah usai' }),
  ).toBeNull();
  expect(screen.queryByRole('button', { name: 'Daftar mabit' })).toBeNull();
  const user = userEvent.setup();
  await user.type(code, 'ABCD-EFGH');
  await user.click(screen.getByRole('button', { name: 'Pulihkan akses' }));
  const next = await screen.findByRole('link', { name: /Lanjut ke Pesan/ });
  expect(recover).toHaveBeenCalledWith('ABCD-EFGH', 'event');
  expect(screen.getByText('WXYZ-5678')).toBeTruthy();
  expect(next.getAttribute('href')).toBe('/e/test/capsule');
  cache.clear();
});
