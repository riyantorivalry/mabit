// @vitest-environment jsdom
import React from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QuizContent, QuizQuestionCard } from './QuizPage';
import { QuestionEditor, ThemeEditor } from './QuizAdmin';
import {
  answerQuiz,
  loadQuiz,
  startQuiz,
  type QuizQuestion,
  type QuizTheme,
} from './api';
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('./api', async (original) => ({
  ...(await original<typeof import('./api')>()),
  loadQuiz: vi.fn(),
  answerQuiz: vi.fn(),
  startQuiz: vi.fn(),
}));
const theme: QuizTheme = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Adab sehari-hari',
  description: 'Belajar bareng',
  published: true,
  version: 1,
};
const question: QuizQuestion = {
  id: '22222222-2222-4222-8222-222222222222',
  themeId: theme.id,
  prompt: 'Saat teman sedang cerita, apa pilihanmu?',
  options: ['Dengarkan dulu', 'Langsung potong', 'Ganti topik', 'Main HP'],
  correctIndex: null,
  explanation: null,
  source: null,
  published: true,
  version: 1,
  hasAnswers: null,
  answer: null,
  attempt: null,
};
const running = () => ({
  ...question,
  attempt: {
    startedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 10000).toISOString(),
    expired: false,
  },
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it('requires a selected answer, submits option zero correctly and locks input while waiting for the server', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  const active = running();
  const view = render(
    <QuizQuestionCard
      question={active}
      number={1}
      canPlay
      pending={false}
      send={send}
    />,
  );
  const button = screen.getByRole('button', {
    name: 'Kirim jawaban',
  }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  expect(screen.queryByText('Jawaban benar')).toBeNull();
  await user.click(screen.getByLabelText(/Dengarkan dulu/));
  await user.click(button);
  expect(send).toHaveBeenCalledExactlyOnceWith(0);
  view.rerender(
    <QuizQuestionCard
      question={active}
      number={1}
      canPlay
      pending
      send={send}
    />,
  );
  expect(
    (
      screen.getByRole('button', {
        name: 'Menyimpan jawaban…',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(screen.getByLabelText(/Dengarkan dulu/).matches(':disabled')).toBe(
    true,
  );
});
it('opens feedback after the global quiz ends and prevents editing or resubmitting it', async () => {
  const send = vi.fn();
  render(
    <QuizQuestionCard
      question={{
        ...question,
        correctIndex: 0,
        explanation: 'Dengarkan sebelum menanggapi.',
        answer: { selectedIndex: 1, correct: false, points: 0 },
      }}
      number={1}
      canPlay={false}
      reviewOpen
      pending={false}
      send={send}
    />,
  );
  expect(screen.getByText('Dengarkan sebelum menanggapi.')).toBeTruthy();
  expect(screen.getByText('Jawaban benar')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Kirim jawaban' })).toBeNull();
  await userEvent.click(screen.getByLabelText(/Dengarkan dulu/));
  expect(send).not.toHaveBeenCalled();
});
it('does not start another trivia timer after an expired question until Lanjut is pressed', async () => {
  const next = {
    ...question,
    id: '44444444-4444-4444-8444-444444444444',
    prompt: '',
    options: [],
  };
  const data = {
    reviewOpen: false,
    canPlay: true,
    blockReason: null,
    serverTime: new Date().toISOString(),
    clockOffset: 0,
    rankingState: 'live' as const,
    rankingVersion: 0,
    score: 0,
    themes: [theme],
    questions: [
      {
        ...question,
        attempt: {
          startedAt: new Date(Date.now() - 20000).toISOString(),
          expiresAt: new Date(Date.now() - 10000).toISOString(),
          expired: true,
        },
      },
      next,
    ],
  };
  vi.mocked(loadQuiz).mockResolvedValue(data);
  vi.mocked(startQuiz).mockResolvedValue(data);
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={cache}>
      <QuizContent eventId="event" userId="user" />
    </QueryClientProvider>,
  );
  await userEvent.click(
    await screen.findByRole('button', { name: /Adab sehari-hari/ }),
  );
  await screen.findByRole('button', { name: 'Lanjut' });
  expect(startQuiz).not.toHaveBeenCalled();
  expect(screen.queryByRole('timer')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
  await waitFor(() =>
    expect(startQuiz).toHaveBeenCalledWith(expect.anything(), 'event', next.id),
  );
});
it('does not claim points on failure and updates progress only after the saved snapshot arrives', async () => {
  const user = userEvent.setup(),
    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  const data = {
    reviewOpen: false,
    canPlay: true,
    blockReason: null,
    serverTime: new Date().toISOString(),
    clockOffset: 0,
    rankingState: 'live' as const,
    rankingVersion: 0,
    score: 0,
    themes: [theme],
    questions: [{ ...question, prompt: '', options: [] }],
  };
  vi.mocked(loadQuiz).mockResolvedValue(data);
  const active = running();
  vi.mocked(startQuiz).mockImplementationOnce(async () => {
    const started = { ...data, questions: [active] };
    vi.mocked(loadQuiz).mockResolvedValue(started);
    return started;
  });
  vi.mocked(answerQuiz)
    .mockRejectedValueOnce(new Error('Internet terputus'))
    .mockImplementationOnce(async () => {
      vi.mocked(loadQuiz).mockResolvedValue({
        ...data,
        score: 10,
        questions: [
          {
            ...question,
            correctIndex: 0,
            explanation: 'Dengarkan sebelum menanggapi.',
            answer: { selectedIndex: 0, correct: true, points: 10 },
          },
        ],
      });
    });
  render(
    <QueryClientProvider client={client}>
      <QuizContent eventId="event" userId="user" />
    </QueryClientProvider>,
  );
  await user.click(
    await screen.findByRole('button', { name: /Adab sehari-hari/ }),
  );
  expect(screen.queryByRole('navigation', { name: 'Pilih soal' })).toBeNull();
  await user.click(await screen.findByLabelText(/Dengarkan dulu/));
  await user.click(screen.getByRole('button', { name: 'Kirim jawaban' }));
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    'Internet terputus',
  );
  expect(screen.queryByText('Betul! +10 poin buat kamu.')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Kirim jawaban' }));
  expect(
    await screen.findByText('Semua soal yang tersedia sudah kamu coba.'),
  ).toBeTruthy();
  expect(screen.queryByText('Dengarkan sebelum menanggapi.')).toBeNull();
  expect(screen.queryByText('Jawaban benar')).toBeNull();
  await waitFor(() =>
    expect(answerQuiz).toHaveBeenLastCalledWith(
      expect.anything(),
      'event',
      question.id,
      0,
    ),
  );
  expect(screen.getByText('10', { selector: 'strong' })).toBeTruthy();
  cleanup();
  client.clear();
});
it('keeps closed quizzes readable while blocking new submissions', () => {
  render(
    <QuizQuestionCard
      question={running()}
      number={1}
      canPlay={false}
      pending={false}
      send={() => {}}
    />,
  );
  expect(screen.getByLabelText(/Dengarkan dulu/).matches(':disabled')).toBe(
    true,
  );
  expect(
    (screen.getByRole('button', { name: 'Kirim jawaban' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
});
it('expires the countdown based on its original deadline and cannot reset it by remounting the question', () => {
  vi.useFakeTimers();
  const q = running(),
    send = vi.fn(),
    expired = vi.fn();
  const view = render(
    <QuizQuestionCard
      question={q}
      number={1}
      canPlay
      pending={false}
      send={send}
      expired={expired}
    />,
  );
  expect(screen.getByRole('timer').textContent).toContain('10');
  act(() => {
    vi.advanceTimersByTime(10001);
  });
  expect(
    screen.getByText('Waktunya habis. Soal ini sudah ditutup.'),
  ).toBeTruthy();
  expect(screen.getByLabelText(/Dengarkan dulu/).matches(':disabled')).toBe(
    true,
  );
  expect(send).not.toHaveBeenCalled();
  expect(expired).toHaveBeenCalledOnce();
  view.unmount();
  render(
    <QuizQuestionCard
      question={q}
      number={1}
      canPlay
      pending={false}
      send={send}
    />,
  );
  expect(
    screen.getByText('Waktunya habis. Soal ini sudah ditutup.'),
  ).toBeTruthy();
});
it.each(['answered', 'expired'])(
  'hides stale feedback and colored answer markers before the finale for an %s question',
  (state) => {
    const attempt = {
      startedAt: new Date(Date.now() - 11000).toISOString(),
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      expired: true,
    };
    const view = render(
      <QuizQuestionCard
        question={{
          ...question,
          correctIndex: 0,
          explanation: 'Pembahasan rahasia',
          source: 'Sumber rahasia',
          attempt,
          answer:
            state === 'answered'
              ? { selectedIndex: 0, correct: true, points: 10 }
              : null,
        }}
        number={1}
        canPlay
        pending={false}
        send={() => {}}
      />,
    );
    expect(screen.queryByText('Pembahasan rahasia')).toBeNull();
    expect(screen.queryByText(/Sumber rahasia/)).toBeNull();
    expect(screen.queryByText('Jawaban benar')).toBeNull();
    expect(screen.queryByText('Betul! +10 poin buat kamu.')).toBeNull();
    expect(
      view.container.querySelector(
        '.quiz-option.correct,.quiz-option.wrong,.quiz-result.is-correct',
      ),
    ).toBeNull();
  },
);
it('opens read-only explanations for unattempted questions after the global quiz is finished', () => {
  render(
    <QuizQuestionCard
      question={{
        ...question,
        correctIndex: 0,
        explanation: 'Dengarkan dulu dengan baik.',
      }}
      number={1}
      canPlay={false}
      reviewOpen
      pending={false}
      send={() => {}}
    />,
  );
  expect(screen.getByText('Dengarkan dulu dengan baik.')).toBeTruthy();
  expect(screen.getByText('Jawaban benar')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Mulai soal/ })).toBeNull();
  expect(screen.getByLabelText(/Dengarkan dulu/).matches(':disabled')).toBe(
    true,
  );
});
it('keeps the existing theme name fixed while allowing its description to change', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(<ThemeEditor theme={theme} pending={false} send={send} />);
  expect(
    (screen.getByLabelText('Nama tema') as HTMLInputElement).readOnly,
  ).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Simpan tema' }));
  expect(send).toHaveBeenCalledWith({
    action: 'theme',
    id: theme.id,
    version: theme.version,
    payload: {
      title: theme.title,
      description: theme.description,
      published: true,
    },
  });
});
it('requires theme and source review before publishing a trivia question', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <QuestionEditor
      question={{
        ...question,
        correctIndex: 0,
        explanation: 'Penjelasan yang sudah diperiksa.',
        source: 'Sahih al-Bukhari 481 - https://sunnah.com/bukhari:481',
        hasAnswers: false,
      }}
      themes={[theme]}
      defaultTheme={theme.id}
      pending={false}
      send={send}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Simpan soal' }));
  expect(send).not.toHaveBeenCalled();
  await user.click(
    screen.getByLabelText(
      'Saya sudah memastikan soal sesuai tema yang dipilih.',
    ),
  );
  await user.click(
    screen.getByLabelText(
      'Saya sudah mengecek rujukan, kunci jawaban, dan kesahihan riwayatnya.',
    ),
  );
  await user.click(screen.getByRole('button', { name: 'Simpan soal' }));
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        published: true,
        themeFit: true,
        sourceChecked: true,
      }),
    }),
  );
});
it('freezes scored question fields but lets admins hide the original without changing its key', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <QuestionEditor
      question={{
        ...question,
        hasAnswers: true,
        correctIndex: 0,
        explanation: 'Dengarkan dahulu.',
        source: '',
      }}
      themes={[theme]}
      defaultTheme={theme.id}
      pending={false}
      send={send}
    />,
  );
  expect(screen.getByLabelText('Pertanyaan').matches(':disabled')).toBe(true);
  await user.click(screen.getByLabelText('Tampilkan soal ke peserta'));
  await user.click(screen.getByRole('button', { name: 'Simpan soal' }));
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      action: 'question',
      id: question.id,
      version: 1,
      payload: expect.objectContaining({
        published: false,
        correctIndex: 0,
        prompt: question.prompt,
        options: question.options,
      }),
    }),
  );
});
