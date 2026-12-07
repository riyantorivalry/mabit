// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { myParticipant } from './features/registration/api';
vi.mock('./features/registration/api', () => ({
  loadEvent: vi.fn(async () => ({
    id: 'event',
    slug: 'test',
    title: 'Mabit',
    starts_at: null,
    ends_at: null,
  })),
  myParticipant: vi.fn(),
  register: vi.fn(),
  recover: vi.fn(),
  reissue: vi.fn(),
}));
vi.mock('./lib/supabase', () => ({ supabase: {} }));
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
    await screen.findByText('Sampai bertemu, Ahmad!', {}, { timeout: 4000 });
    for (const name of [
      'Main kuis pribadi',
      'Ikut Tantangan Kenalan',
      'Kuis wajib setelah sesi',
      'Buku Kenangan & foto pribadiku',
    ]) {
      expect(!!screen.queryByRole('link', { name })).toBe(
        status === 'checked_in',
      );
    }
    expect(!!screen.queryByText('Foto profil aktif')).toBe(
      status === 'checked_in',
    );
    expect(!!screen.queryByText('Unggah foto aktif')).toBe(
      status === 'checked_in',
    );
  });
}
