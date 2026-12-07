import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Clock, Trophy } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { GameError } from '../game/GameShared';
import { answerQuiz, loadQuiz, startQuiz, type QuizQuestion } from './api';
import RequiredQuizNotice from './RequiredQuizNotice';

export const blockMessages: Record<string, string> = {
  missions:
    'Kelompokmu sedang menjalankan misi. Kuis terbuka lagi setelah panitia menyetujui misi kelompokmu atau sesinya berakhir.',
  quiet:
    'Lagi jeda dulu. Ikuti arahan panitia, ya. Kuis bisa dilanjutkan setelah permainan dibuka lagi.',
  final: 'Kuis sudah selesai dan skor akhir sudah dikunci. Makasih sudah ikut!',
  closed:
    'Kuis sedang ditutup. Kamu masih bisa lihat hasil yang sudah dikerjakan.',
};
const done = (q: QuizQuestion) => !!q.answer || !!q.attempt?.expired;

export function QuizContent({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const cache = useQueryClient(),
    queryKey = ['quiz', 'participant', userId, eventId];
  const query = useQuery({
    queryKey,
    queryFn: () => loadQuiz(supabase!, eventId),
    retry: false,
    refetchInterval: 15000,
  });
  const [themeId, setThemeId] = useState<string | null>(null),
    [questionId, setQuestionId] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: ({ id, selected }: { id: string; selected: number }) =>
      answerQuiz(supabase!, eventId, id, selected),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey });
    },
    onError: async () => {
      await cache.invalidateQueries({ queryKey });
    },
  });
  const start = useMutation({
    mutationFn: (id: string) => startQuiz(supabase!, eventId, id),
    onSuccess: async (data, id) => {
      await cache.cancelQueries({ queryKey });
      cache.setQueryData(queryKey, data);
      setQuestionId(id);
      setThemeId(data.questions.find((q) => q.id === id)?.themeId ?? null);
    },
    onError: async () => {
      await cache.invalidateQueries({ queryKey });
    },
  });
  if (query.isPending) return <p role="status">Memuat tema dan soal…</p>;
  if (!query.data)
    return (
      <GameError
        message={query.error?.message || 'Kuis belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data,
    theme = data.themes.find((t) => t.id === themeId);
  const questions = data.questions.filter((q) => q.themeId === theme?.id);
  const active = data.questions.find(
    (q) => q.attempt && !q.attempt.expired && !q.answer,
  );
  const current = data.reviewOpen
    ? (questions.find((q) => q.id === questionId) ?? questions[0])
    : (questions.find((q) => q.attempt && !done(q)) ??
      questions.find((q) => !done(q)));
  const answered = questions.filter(done).length;
  const choose = (id: string) => {
    setQuestionId(id);
    mutation.reset();
    start.reset();
  };
  return (
    <div className={`quiz-content ${theme ? 'is-playing' : ''}`}>
      <RequiredQuizNotice eventId={eventId} userId={userId} />
      <div className="game-title quiz-page-title">
        <div>
          <div className="section-label">BELAJAR SEDIKIT, SERUNYA BANYAK</div>
          <h1>Kuis buat kamu.</h1>
          <p className="muted">
            {data.reviewOpen
              ? 'Kuis sudah selesai. Pilih tema untuk lihat jawaban dan pembahasannya.'
              : 'Trivia Al-Qur’an, hadis sahih, dan sirah yang bikin penasaran. Semua soal yang tersedia dalam tema bisa dimainkan, tanpa kuota soal per tema. Tiap soal 10 detik; urutan soal dan pilihan diacak buat tiap peserta.'}
          </p>
        </div>
        <div className="quiz-score">
          <Trophy size={24} />
          <strong key={data.score} className="score-change">
            {data.score}
          </strong>
          <span>poin kuis</span>
        </div>
      </div>
      <details className="quiz-rules">
        <summary>Cara main · 10 detik per soal</summary>
        <p className="notice">
          Benar +10 poin, salah atau kehabisan waktu 0. Waktu dimulai saat kamu
          tekan Mulai soal dan tetap berjalan meski pindah halaman atau refresh.
          Jawaban pertama yang dihitung. Skor kuis terpisah dari Lentera.
        </p>
      </details>
      {!data.canPlay && (
        <p className="notice" role="status">
          {blockMessages[data.blockReason ?? 'closed'] ?? blockMessages.closed}
        </p>
      )}
      {data.rankingState === 'hidden' && (
        <p className="notice">
          Peringkat disimpan dulu. Hasil akhirnya diumumkan saat penutupan, ya.
        </p>
      )}
      {active && active.id !== current?.id && (
        <p className="notice">
          Ada satu soal yang waktunya sedang berjalan.{' '}
          <button
            className="text-button"
            onClick={() => {
              setThemeId(active.themeId);
              choose(active.id);
            }}
          >
            Lanjutkan soal berjalan
          </button>
        </p>
      )}
      {!data.canPlay &&
      (data.blockReason === 'missions' || data.blockReason === 'quiet') ? (
        <section className="game-panel">
          <h2>Fokus ke kegiatan dulu, yuk.</h2>
          <p>
            Kelompok yang sudah selesai bisa memakai sisa waktu untuk kuis.
            Waktu soal yang sudah dibuka tetap berjalan dan tidak diulang.
          </p>
        </section>
      ) : !theme ? (
        <div className="quiz-theme-grid">
          {data.themes.map((t) => {
            const items = data.questions.filter((q) => q.themeId === t.id),
              completed = items.filter(done).length;
            return (
              <button
                className="quiz-theme"
                key={t.id}
                disabled={!items.length}
                onClick={() => {
                  setThemeId(t.id);
                  setQuestionId(null);
                  mutation.reset();
                  start.reset();
                }}
              >
                <BookOpen size={25} />
                <h2>{t.title}</h2>
                <p>{t.description}</p>
                <span>
                  {items.length
                    ? `${completed}/${items.length} soal selesai`
                    : 'Soalnya lagi disiapkan'}
                </span>
                <progress value={completed} max={items.length || 1} />
              </button>
            );
          })}
          {!data.themes.length && (
            <p className="game-panel">
              Panitia lagi menyiapkan temanya. Coba buka lagi nanti, ya.
            </p>
          )}
        </div>
      ) : (
        <>
          <button
            className="text-button"
            onClick={() => {
              setThemeId(null);
              mutation.reset();
              start.reset();
            }}
          >
            <ArrowLeft size={16} /> Pilih tema lain
          </button>
          <section className="game-panel quiz-play-panel">
            <div className="section-label">
              {answered}/{questions.length} SOAL SELESAI
            </div>
            <h2>{theme.title}</h2>
            <p className="muted">{theme.description}</p>
            {data.reviewOpen && (
              <div>
                <button
                  className="secondary"
                  disabled={!current || questions.indexOf(current) === 0}
                  onClick={() =>
                    choose(questions[questions.indexOf(current!) - 1].id)
                  }
                >
                  Pembahasan sebelumnya
                </button>{' '}
                <button
                  className="secondary"
                  disabled={
                    !current ||
                    questions.indexOf(current) === questions.length - 1
                  }
                  onClick={() =>
                    choose(questions[questions.indexOf(current!) + 1].id)
                  }
                >
                  Pembahasan berikutnya
                </button>
              </div>
            )}
            {current ? (
              <QuizQuestionCard
                key={current.id}
                question={current}
                autoStart={answered === 0}
                startLabel="Lanjut"
                number={questions.indexOf(current) + 1}
                canPlay={data.canPlay}
                clockOffset={data.clockOffset}
                reviewOpen={data.reviewOpen}
                pending={mutation.isPending || start.isPending}
                error={mutation.error?.message || start.error?.message}
                start={() => start.mutate(current.id)}
                expired={() => void query.refetch()}
                send={(selected) =>
                  mutation.mutate({ id: current.id, selected })
                }
              />
            ) : (
              <p>
                {questions.length
                  ? 'Semua soal yang tersedia sudah kamu coba.'
                  : 'Belum ada soal di tema ini.'}
              </p>
            )}
            {!!questions.length && answered === questions.length && (
              <p className="game-success" role="status">
                {data.reviewOpen
                  ? 'Tema ini sudah selesai. Yuk, baca pembahasannya!'
                  : 'Semua soal yang tersedia di tema ini sudah kamu coba. Coba tema lain atau kembali saat panitia menambah soal baru. Pembahasan dibuka setelah kuis selesai.'}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export function QuizQuestionCard({
  question: q,
  autoStart = false,
  startLabel = 'Mulai soal · 10 detik',
  canPlay,
  pending,
  error,
  send,
  start,
  expired,
  clockOffset = 0,
  reviewOpen = false,
}: {
  question: QuizQuestion;
  number: number;
  autoStart?: boolean;
  startLabel?: string;
  canPlay: boolean;
  pending: boolean;
  error?: string;
  send: (selected: number) => void;
  start?: () => void;
  expired?: () => void;
  clockOffset?: number;
  reviewOpen?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null),
    [now, setNow] = useState(Date.now);
  const requested = useRef(false);
  useEffect(() => {
    if (
      autoStart &&
      !q.attempt &&
      !q.answer &&
      !reviewOpen &&
      canPlay &&
      !pending &&
      !error &&
      !requested.current
    ) {
      requested.current = true;
      start?.();
    }
  }, [
    autoStart,
    q.attempt,
    q.answer,
    reviewOpen,
    canPlay,
    pending,
    error,
    start,
  ]);
  const reported = useRef(false);
  const questionPanel = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (
      q.attempt &&
      !q.answer &&
      !reviewOpen &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 650px)').matches
    ) {
      questionPanel.current?.scrollIntoView({
        behavior: 'auto',
        block: 'start',
      });
    }
  }, [q.attempt?.startedAt, !!q.answer, reviewOpen]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, []);
  const remainingMs = q.attempt
    ? Math.max(0, Date.parse(q.attempt.expiresAt) - now - clockOffset)
    : 10000;
  const remaining = Math.ceil(remainingMs / 1000);
  const timeUp =
    !!q.attempt && (q.attempt.expired || remaining === 0) && !q.answer;
  useEffect(() => {
    if (timeUp && !q.attempt?.expired && !reported.current) {
      reported.current = true;
      expired?.();
    }
  }, [timeUp, q.attempt?.expired, expired]);
  const choice = q.answer?.selectedIndex ?? selected;
  let feedbackTitle = 'Soal ini belum kamu jawab.';
  if (!reviewOpen)
    feedbackTitle = q.answer
      ? 'Jawabanmu sudah disimpan.'
      : 'Waktunya habis. Soal ini sudah ditutup.';
  else if (q.answer)
    feedbackTitle =
      q.answer.correct === true
        ? 'Betul! +10 poin buat kamu.'
        : q.answer.correct === false
          ? 'Belum tepat. Yuk, lihat pembahasannya.'
          : 'Jawabanmu sudah disimpan.';
  else if (timeUp) feedbackTitle = 'Waktunya habis. Soal ini mendapat 0 poin.';
  if (!q.attempt && !q.answer && !reviewOpen)
    return (
      <div className="quiz-question quiz-start">
        <h3>{autoStart && !error ? 'Menyiapkan soal...' : 'Siap mulai?'}</h3>
        <p>
          {!autoStart && startLabel === 'Lanjut'
            ? 'Lagi jeda. Soal berikutnya dan timer baru dimulai setelah kamu tekan Lanjut. Kamu boleh berhenti atau pindah halaman dulu.'
            : 'Kamu punya 10 detik untuk membaca, memilih, dan mengirim jawaban setelah soal dibuka.'}
        </p>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {(!autoStart || !!error || !canPlay) && (
          <button
            className="primary"
            disabled={!canPlay || pending}
            onClick={start}
          >
            {pending ? 'Membuka soal…' : startLabel}
          </button>
        )}
      </div>
    );
  return (
    <form
      ref={questionPanel}
      className="quiz-question"
      data-timed={!!q.attempt && !q.answer && !timeUp && !reviewOpen}
      onSubmit={(e) => {
        e.preventDefault();
        if (
          selected !== null &&
          !q.answer &&
          canPlay &&
          !pending &&
          !timeUp &&
          !reviewOpen
        )
          send(selected);
      }}
    >
      {!q.answer && !reviewOpen && (
        <div
          className={`quiz-timer ${remaining <= 3 ? 'urgent' : ''}`}
          role="timer"
          aria-label="Sisa waktu soal"
        >
          <Clock size={19} />
          <strong key={remaining}>{remaining}</strong>
          <span>detik tersisa</span>
          <span className="quiz-time-track" aria-hidden="true">
            <i
              style={{
                transform: `scaleX(${Math.min(1, remainingMs / 10000)})`,
              }}
            />
          </span>
        </div>
      )}
      <fieldset
        disabled={reviewOpen || !!q.answer || !canPlay || pending || timeUp}
      >
        <legend>
          <span>{q.prompt}</span>
        </legend>
        {q.options.map((option, i) => (
          <label
            key={i}
            className={`quiz-option ${choice === i ? 'selected' : ''} ${reviewOpen && q.correctIndex === i ? 'correct' : ''} ${reviewOpen && q.answer && choice === i && q.answer.correct === false ? 'wrong' : ''}`}
          >
            <input
              type="radio"
              name={`answer-${q.id}`}
              required
              checked={choice === i}
              onChange={() => setSelected(i)}
            />
            <b>{String.fromCharCode(65 + i)}</b>
            <span>{option}</span>
            {reviewOpen && q.correctIndex === i && (
              <span className="quiz-option-note">Jawaban benar</span>
            )}
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {q.answer || timeUp || reviewOpen ? (
        <div
          className={`quiz-result ${reviewOpen && q.answer?.correct ? 'is-correct' : ''}`}
          role="status"
        >
          <h3>{feedbackTitle}</h3>
          {q.answer && (
            <p>
              Jawabanmu: {String.fromCharCode(65 + q.answer.selectedIndex)}.{' '}
              {q.options[q.answer.selectedIndex]}
            </p>
          )}
          <p>
            {reviewOpen
              ? q.explanation
              : 'Hasil dan pembahasannya dibuka setelah kuis selesai. Sekarang lanjut ke soal berikutnya, yuk.'}
          </p>
          {reviewOpen && q.source && (
            <p className="muted">Bahan bacaan: {q.source}</p>
          )}
        </div>
      ) : (
        <div className="quiz-submit">
          <button
            className="primary"
            disabled={selected === null || pending || !canPlay || timeUp}
          >
            {pending ? 'Menyimpan jawaban…' : 'Kirim jawaban'}
          </button>
          <p className="muted">
            Kirim sebelum waktunya habis, ya. Setelah dikirim, jawabannya tidak
            bisa diganti.
          </p>
        </div>
      )}
    </form>
  );
}
