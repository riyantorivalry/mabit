// @vitest-environment jsdom
import React from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RequiredQuizAdmin from './RequiredQuizAdmin';
import { RequiredQuizContent } from './RequiredQuizPage';
import {
  loadRequired,
  manageRequired,
  playRequired,
  type RequiredData,
} from './requiredApi';
import { loadQuiz, type QuizQuestion } from './api';
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('../staff/api', () => ({ staffClient: { rpc: vi.fn() } }));
vi.mock('./requiredApi', () => ({
  loadRequired: vi.fn(),
  manageRequired: vi.fn(),
  playRequired: vi.fn(),
}));
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  loadQuiz: vi.fn(),
}));
const theme = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Adab sehari-hari',
  description: 'Adab',
  version: 1,
  published: true,
};
const q: QuizQuestion = {
  id: '22222222-2222-4222-8222-222222222222',
  themeId: theme.id,
  prompt: 'Soal yang dibahas di kajian?',
  options: ['Satu', 'Dua', 'Tiga', 'Empat'],
  correctIndex: 0,
  explanation: 'Penjelasan sumber.',
  source: 'Bukhari 481 https://sunnah.com/bukhari:481',
  published: true,
  version: 1,
  hasAnswers: false,
  answer: null,
  attempt: null,
};
const snapshot: RequiredData = {
  serverTime: new Date().toISOString(),
  clockOffset: 0,
  reviewOpen: false,
  blockReason: null,
  quizzes: [],
};
const bank: Awaited<ReturnType<typeof loadQuiz>> = {
  canPlay: true,
  serverTime: new Date().toISOString(),
  clockOffset: 0,
  blockReason: null,
  rankingState: 'live',
  rankingVersion: 0,
  score: 0,
  reviewOpen: false,
  themes: [theme],
  questions: [q],
};
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount(element: React.ReactNode) {
  const cache = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>{element}</QueryClientProvider>
    </MemoryRouter>,
  );
}
it('lets the teacher select the exact questions covered by the session', async () => {
  vi.mocked(loadRequired).mockResolvedValue(snapshot);
  vi.mocked(loadQuiz).mockResolvedValue(bank);
  mount(<RequiredQuizAdmin eventId="event" userId="admin" />);
  const user = userEvent.setup();
  await screen.findByText('Kuis setelah kajian');
  await user.type(
    screen.getByLabelText('Nama sesi kuis wajib'),
    'Setelah kajian adab',
  );
  await user.selectOptions(screen.getByLabelText('Tema materi'), theme.id);
  await user.click(screen.getByRole('checkbox'));
  await user.click(screen.getByRole('button', { name: 'Siapkan kuis wajib' }));
  await waitFor(() =>
    expect(manageRequired).toHaveBeenCalledWith(
      expect.anything(),
      'event',
      'create',
      null,
      0,
      {
        title: 'Setelah kajian adab',
        note: '',
        themeId: theme.id,
        count: 1,
        questionIds: [q.id],
      },
    ),
  );
});
it('closes only the confirmed quiz and returns focus when cancelled', async () => {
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
  const quizId = '33333333-3333-4333-8333-333333333333';
  vi.mocked(loadQuiz).mockResolvedValue(bank);
  vi.mocked(loadRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [
      {
        id: quizId,
        title: 'Kajian adab berteman',
        themeId: theme.id,
        note: '',
        state: 'open',
        version: 2,
        openedAt: null,
        canPlay: false,
        questionCount: 1,
        completed: 0,
        score: 0,
        questions: [q],
        results: [],
      },
    ],
  });
  mount(<RequiredQuizAdmin eventId="event" userId="admin" />);
  const user = userEvent.setup();
  const trigger = await screen.findByRole('button', { name: 'Tutup kuis' });
  await user.click(trigger);
  const dialog = () => screen.getByRole('dialog', { name: 'Tutup kuis wajib' });
  expect(within(dialog()).getByText('Kajian adab berteman')).toBeTruthy();
  fireEvent(dialog(), new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(manageRequired).not.toHaveBeenCalled();
  await user.click(trigger);
  await user.click(
    within(dialog()).getByRole('button', { name: 'Tutup pengiriman kuis' }),
  );
  await waitFor(() =>
    expect(manageRequired).toHaveBeenCalledWith(
      expect.anything(),
      'event',
      'close',
      quizId,
      2,
      {},
    ),
  );
});
it('shows outstanding required work and starts a persisted timed question', async () => {
  const session = {
    id: '33333333-3333-4333-8333-333333333333',
    title: 'Pemahaman kajian',
    note: 'Sesudah kajian',
    themeId: theme.id,
    state: 'open' as const,
    version: 2,
    openedAt: new Date().toISOString(),
    questionCount: 1,
    completed: 0,
    score: 0,
    canPlay: true,
    questions: [
      {
        ...q,
        prompt: '',
        options: [],
        correctIndex: null,
        explanation: null,
        source: null,
      },
    ],
    results: [],
  };
  vi.mocked(loadRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [session],
  });
  vi.mocked(playRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [session],
  });
  mount(<RequiredQuizContent eventId="event" userId="participant" />);
  await screen.findByText(/Wajib dikerjakan/);
  expect(playRequired).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole('button', { name: /Pemahaman kajian/ }),
  );
  expect(screen.queryByText(q.prompt)).toBeNull();
  expect(screen.queryByRole('button', { name: /Mulai soal/ })).toBeNull();
  await waitFor(() =>
    expect(playRequired).toHaveBeenCalledWith(
      expect.anything(),
      'event',
      session.id,
      q.id,
      'start',
      undefined,
    ),
  );
});
it('offers an explicit retry when the first required question fails to start', async () => {
  const session: RequiredData['quizzes'][number] = {
    id: '33333333-3333-4333-8333-333333333333',
    title: 'Kajian untuk retry',
    note: '',
    themeId: theme.id,
    state: 'open',
    version: 2,
    openedAt: null,
    questionCount: 1,
    completed: 0,
    score: 0,
    canPlay: true,
    results: [],
    questions: [
      {
        ...q,
        prompt: '',
        options: [],
        correctIndex: null,
        explanation: null,
        source: null,
      },
    ],
  };
  vi.mocked(loadRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [session],
  });
  vi.mocked(playRequired)
    .mockRejectedValueOnce(Error('Sementara tidak terhubung'))
    .mockResolvedValue({
      ...snapshot,
      quizzes: [
        {
          ...session,
          questions: [
            {
              ...q,
              correctIndex: null,
              explanation: null,
              source: null,
              attempt: {
                startedAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 10000).toISOString(),
                expired: false,
              },
            },
          ],
        },
      ],
    });
  mount(<RequiredQuizContent eventId="event" userId="participant" />);
  await userEvent.click(
    await screen.findByRole('button', { name: /Kajian untuk retry/ }),
  );
  await screen.findByRole('alert');
  await userEvent.click(await screen.findByRole('button', { name: 'Lanjut' }));
  await waitFor(() =>
    expect((screen.getAllByRole('radio')[0] as HTMLInputElement).disabled).toBe(
      false,
    ),
  );
  expect(screen.queryByRole('alert')).toBeNull();
  expect(playRequired).toHaveBeenCalledTimes(2);
});

it('waits for Lanjut after saved progress, including when the page is reopened', async () => {
  const next = {
    ...q,
    id: '44444444-4444-4444-8444-444444444444',
    prompt: '',
    options: [],
    correctIndex: null,
    explanation: null,
    source: null,
  };
  vi.mocked(loadRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        title: 'Kajian',
        note: '',
        themeId: theme.id,
        state: 'open',
        version: 2,
        openedAt: null,
        questionCount: 2,
        completed: 1,
        score: 10,
        canPlay: true,
        questions: [
          { ...q, answer: { selectedIndex: 0, correct: null, points: null } },
          next,
        ],
        results: [],
      },
    ],
  });
  mount(<RequiredQuizContent eventId="event" userId="participant" />);
  await screen.findByRole('button', { name: 'Lanjut' });
  expect(playRequired).not.toHaveBeenCalled();
  expect(screen.queryByRole('timer')).toBeNull();
  cleanup();
  mount(<RequiredQuizContent eventId="event" userId="participant" />);
  await screen.findByRole('button', { name: 'Lanjut' });
  expect(playRequired).not.toHaveBeenCalled();
  vi.mocked(playRequired).mockResolvedValue({ ...snapshot, quizzes: [] });
  await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
  await waitFor(() =>
    expect(playRequired).toHaveBeenCalledWith(
      expect.anything(),
      'event',
      '33333333-3333-4333-8333-333333333333',
      next.id,
      'start',
      undefined,
    ),
  );
});
it('keeps the personal understanding score visible after completion without revealing an answer key', async () => {
  vi.mocked(loadRequired).mockResolvedValue({
    ...snapshot,
    quizzes: [
      {
        id: '33333333-3333-4333-8333-333333333333',
        title: 'Pemahaman kajian',
        note: '',
        themeId: theme.id,
        state: 'open',
        version: 2,
        openedAt: null,
        questionCount: 1,
        completed: 1,
        score: 10,
        canPlay: true,
        questions: [
          {
            ...q,
            correctIndex: null,
            explanation: null,
            source: null,
            answer: { selectedIndex: 0, correct: null, points: null },
          },
        ],
        results: [],
      },
    ],
  });
  mount(<RequiredQuizContent eventId="event" userId="participant" />);
  await screen.findByText(/Nilai pemahamanmu 10\/10/);
  expect(screen.queryByText('Jawaban benar')).toBeNull();
  expect(screen.queryByText('Penjelasan sumber.')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Kirim jawaban' })).toBeNull();
});
