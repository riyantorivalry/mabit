// @vitest-environment jsdom
import React from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProjectorScreen } from './ProjectorPage';
import { CapsuleView } from './CapsulePage';
import { FinaleControls } from './FinaleAdmin';
import { capsuleSvg } from './card';
import type { CapsuleSnapshot, DisplaySnapshot, FinaleSnapshot } from './api';
const id1 = '11111111-1111-4111-8111-111111111111',
  id2 = '22222222-2222-4222-8222-222222222222';
const display: DisplaySnapshot = {
  quizRankingState: 'live',
  quizLeaderboard: [],
  title: 'Jejak Sahabat',
  mode: 'active',
  phase: 'progress',
  serverTime: '2026-11-14T00:00:00Z',
  total: 190,
  target: 266,
  teams: [
    { name: 'Salman Al-Farisi', completed: 5, score: 190 },
    { name: 'Bilal bin Rabah', completed: 0, score: 0 },
  ],
  fragments: [],
  solution: null,
  message: null,
};
const finale: FinaleSnapshot = {
  version: 2,
  phase: 'puzzle',
  mode: 'active',
  startedAt: '2026-11-14T00:00:00Z',
  completedAt: null,
  unlockedAt: null,
  total: 190,
  target: 266,
  message: 'Pesan penutup pribadi sebelum terbit.',
  solution: 'Langkah kecil bersama.',
  overrideReason: null,
  fragments: [
    {
      id: id2,
      teamId: id2,
      teamName: 'Bilal bin Rabah',
      body: 'bersama.',
      issued: true,
      sequence: 2,
      fallbackReason: null,
      eligible: false,
    },
    {
      id: id1,
      teamId: id1,
      teamName: 'Salman Al-Farisi',
      body: 'Langkah kecil',
      issued: true,
      sequence: 1,
      fallbackReason: null,
      eligible: true,
    },
  ],
};
const capsule: CapsuleSnapshot = {
  unlocked: true,
  message: 'Terima kasih sudah bertumbuh bersama.',
  expiresAt: '2026-12-14T00:00:00Z',
  award: {
    nickname: 'Farhan',
    teamName: 'Salman Al-Farisi',
    eventTitle: 'Jejak Sahabat',
    completedMissions: 5,
    badge: 'Sahabat Seperjalanan',
    issuedAt: '2026-11-14T00:00:00Z',
  },
  survey: null,
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function renderCapsule(data: CapsuleSnapshot, send = vi.fn()) {
  const client = new QueryClient();
  const result = render(
    <QueryClientProvider client={client}>
      <CapsuleView data={data} send={send} pending={false} />
    </QueryClientProvider>,
  );
  return { ...result, client };
}
it('projects group aggregates with no individual leaderboard', () => {
  render(
    <ProjectorScreen
      data={display}
      capsuleUrl="https://example.test/capsule"
    />,
  );
  expect(screen.getByText('190', { selector: 'strong' })).toBeTruthy();
  expect(screen.getByText('Salman Al-Farisi')).toBeTruthy();
  expect(screen.getByLabelText('5 dari 5 misi selesai')).toBeTruthy();
  expect(screen.queryByText('Farhan')).toBeNull();
});
it('shows all twenty groups together at projection sizes', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <ProjectorScreen
      data={{
        ...display,
        teams: Array.from({ length: 20 }, (_, index) => ({
          name: `Kelompok ${index + 1}`,
          completed: 3,
          score: 120,
        })),
      }}
      view="event"
      capsuleUrl="https://example.test/capsule"
    />,
  );
  expect(
    screen.getAllByRole('heading', { name: /^Kelompok \d+$/ }),
  ).toHaveLength(20);
  expect(screen.getByRole('heading', { name: 'Kelompok 20' })).toBeTruthy();
  expect(screen.queryByText(/Halaman 1\//)).toBeNull();
});
it('quiet mode shows no score, puzzle or QR even if stale data is supplied', () => {
  render(
    <ProjectorScreen
      data={{
        ...display,
        mode: 'quiet',
        phase: 'unlocked',
        message: 'Secret capsule message',
        quizLeaderboard: [
          { rank: 1, nickname: 'Jago Kuis', score: 100, correct: 10 },
        ],
      }}
      capsuleUrl="https://example.test/capsule"
    />,
  );
  expect(screen.getByText('Waktunya hening')).toBeTruthy();
  expect(screen.queryByText('190')).toBeNull();
  expect(screen.queryByText('Salman Al-Farisi')).toBeNull();
  expect(screen.queryByText('Secret capsule message')).toBeNull();
  expect(screen.queryByText('Jago Kuis')).toBeNull();
});
it('projects the personal quiz leaderboard separately from cooperative Lentera', () => {
  render(
    <ProjectorScreen
      data={{
        ...display,
        quizLeaderboard: [
          { rank: 1, nickname: 'Jago Kuis', score: 100, correct: 10 },
        ],
      }}
      capsuleUrl="https://example.test/capsule"
    />,
  );
  expect(screen.getByText('Jago Kuis')).toBeTruthy();
  expect(screen.getByLabelText('10 besar kuis pribadi').textContent).toContain(
    '100',
  );
  expect(screen.getByText('190', { selector: 'strong' })).toBeTruthy();
});
it('hides stale quiz scores before the finale announcement even if they remain in memory', () => {
  render(
    <ProjectorScreen
      data={{
        ...display,
        quizRankingState: 'hidden',
        quizLeaderboard: [
          { rank: 1, nickname: 'Rahasia Akhir', score: 100, correct: 10 },
        ],
      }}
      capsuleUrl="https://example.test/capsule"
      view="quiz"
    />,
  );
  expect(screen.queryByText('Rahasia Akhir')).toBeNull();
  expect(screen.getByText('Peringkat disimpan dulu, ya.')).toBeTruthy();
});
it('shows the top ten acquaintances on their own screen and hides stale results', () => {
  const data: DisplaySnapshot = {
    ...display,
    friendLeaderboard: Array.from({ length: 10 }, (_, index) => ({
      rank: index + 1,
      nickname: `Teman ${index + 1}`,
      count: 20 - index,
    })),
    quizLeaderboard: [
      { rank: 1, nickname: 'Jago Kuis', score: 100, correct: 10 },
    ],
  };
  const capsuleUrl = 'https://example.test/capsule';
  const { rerender } = render(
    <ProjectorScreen data={data} view="friends" capsuleUrl={capsuleUrl} />,
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(10);
  expect(screen.getByText('Teman 10')).toBeTruthy();
  expect(screen.queryByText('Jago Kuis')).toBeNull();
  rerender(
    <ProjectorScreen
      data={{ ...data, quizRankingState: 'hidden' }}
      view="friends"
      capsuleUrl={capsuleUrl}
    />,
  );
  expect(screen.queryByText('Teman 10')).toBeNull();
  rerender(
    <ProjectorScreen
      data={{ ...data, quizRankingState: 'revealed' }}
      view="friends"
      capsuleUrl={capsuleUrl}
    />,
  );
  expect(
    screen.getByRole('heading', { name: 'Hasil akhir Tantangan Kenalan' }),
  ).toBeTruthy();
});
it('ready projection still waits for explicit capsule publication', () => {
  render(
    <ProjectorScreen
      data={{
        ...display,
        phase: 'ready',
        solution: 'Pesan kita tersusun.',
        total: 270,
      }}
      capsuleUrl="https://example.test/capsule"
    />,
  );
  expect(
    screen.getByText(/Tunggu panitia membuka Pesan & Kartu Kenangan/),
  ).toBeTruthy();
  expect(screen.queryByText('Pesan & Kartu Kenangan sudah dibuka!')).toBeNull();
});
it('requires saving the reordered board before confirming the puzzle', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(<FinaleControls liveData={finale} send={send} pending={false} />);
  await user.click(
    screen.getByRole('button', { name: 'Naikkan potongan Salman Al-Farisi' }),
  );
  await user.click(
    screen.getByRole('button', { name: 'Tampilkan susunan di proyektor' }),
  );
  expect(send).toHaveBeenCalledWith({
    action: 'order',
    version: 2,
    payload: { fragmentIds: [id1, id2] },
  });
  expect(
    (
      screen.getByRole('button', {
        name: 'Selesaikan susunan',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
});
it('requires a meaningful override reason when the target or puzzle is not ready', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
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
  render(<FinaleControls liveData={finale} send={send} pending={false} />);
  const button = screen.getByRole('button', {
    name: 'Buka Pesan & Kartu Kenangan untuk peserta',
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  await user.click(screen.getByLabelText(/Buka lebih awal karena/));
  await user.click(button);
  expect(send).not.toHaveBeenCalled();
  await user.type(
    screen.getByLabelText('Alasan pembukaan khusus'),
    'Jadwal dipersingkat karena kondisi lokasi.',
  );
  await user.click(button);
  await user.click(
    screen.getByRole('button', { name: 'Buka dan tampilkan di proyektor' }),
  );
  expect(send).toHaveBeenCalledWith({
    action: 'unlock',
    version: 2,
    payload: { note: 'Jadwal dipersingkat karena kondisi lokasi.' },
  });
});
it('never exposes a capsule card or draft message before unlocking', () => {
  renderCapsule({
    ...capsule,
    unlocked: false,
    award: null,
    message: null,
    expiresAt: null,
  });
  expect(screen.getByText('Pesan & Kartu Kenangan belum dibuka')).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Unduh kartu kenangan' }),
  ).toBeNull();
});
it('makes the card downloadable before any optional survey response', () => {
  renderCapsule(capsule);
  expect(
    screen.getByRole('img', { name: /Kartu kenangan Farhan/ }),
  ).toBeTruthy();
  expect(
    (
      screen.getByRole('button', {
        name: 'Unduh kartu kenangan',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  expect(screen.getByText(/Masukan untuk panitia \(opsional\)/)).toBeTruthy();
});
it('sends an optional private survey independently of the award', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  renderCapsule(capsule, send);
  await user.click(screen.getByText(/Masukan untuk panitia \(opsional\)/));
  await user.selectOptions(
    screen.getByLabelText('Dapat teman baru, nggak?'),
    'true',
  );
  await user.type(
    screen.getByLabelText('Bagian mana yang paling seru buatmu?'),
    'Diskusi kelompok',
  );
  await user.click(screen.getByRole('button', { name: 'Kirim masukan' }));
  expect(send).toHaveBeenCalledWith({
    action: 'survey',
    version: 0,
    payload: {
      madeFriend: true,
      favorite: 'Diskusi kelompok',
      improvement: '',
    },
  });
  expect(
    screen.getByRole('button', { name: 'Unduh kartu kenangan' }),
  ).toBeTruthy();
});
it('exports a self-contained card with escaped text and no external resources', () => {
  const svg = capsuleSvg({
    ...capsule.award!,
    nickname: '<script>alert("x")</script>&',
  });
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  expect(doc.querySelector('script')).toBeNull();
  expect(doc.documentElement.textContent).toContain(
    '<script>alert("x")</script>&',
  );
  expect(svg).not.toContain('href=');
  expect(doc.documentElement.getAttribute('width')).toBe('1000');
});
