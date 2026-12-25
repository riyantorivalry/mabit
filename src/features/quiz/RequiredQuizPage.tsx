import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ParticipantFeature from '../ParticipantFeature';
import Feedback from '../Feedback';
import { supabase } from '../../lib/supabase';
import { loadRequired, playRequired, type RequiredData } from './requiredApi';
import { QuizQuestionCard, blockMessages } from './QuizContent';
import './quiz.css';
export default function RequiredQuizPage() {
  return (
    <ParticipantFeature title="Kuis wajib">
      {(eventId, userId) => (
        <RequiredQuizContent
          key={`${eventId}:${userId}`}
          eventId={eventId}
          userId={userId}
        />
      )}
    </ParticipantFeature>
  );
}
export function RequiredQuizContent({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const cache = useQueryClient(),
    key = ['required-quiz', 'participant', userId, eventId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadRequired(supabase!, eventId),
    retry: false,
    refetchInterval: 15000,
  });
  const [quizId, setQuiz] = useState<string | null>(null),
    [itemId, setItem] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: ({
      quiz,
      item,
      action,
      selected,
    }: {
      quiz: string;
      item: string;
      action: 'start' | 'answer';
      selected?: number;
    }) => playRequired(supabase!, eventId, quiz, item, action, selected),
    onSuccess: async (data: RequiredData, input) => {
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData(key, data);
      setQuiz(input.quiz);
      setItem(input.item);
    },
    onError: () => cache.invalidateQueries({ queryKey: key }),
  });
  if (query.isPending) return <p role="status">Menyiapkan kuis wajib…</p>;
  if (!query.data)
    return (
      <div className="game-panel">
        <p role="alert">{query.error?.message}</p>
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </div>
    );
  const data = query.data,
    done = (q: RequiredData['quizzes'][number]['questions'][number]) =>
      !!q.answer || !!q.attempt?.expired;
  const active = data.quizzes.find((s) =>
    s.questions.some((q) => q.attempt && !done(q)),
  );
  const session =
    data.quizzes.find((s) => s.id === quizId) ??
    active ??
    (data.reviewOpen
      ? data.quizzes[0]
      : data.quizzes.find((s) => s.completed > 0));
  const current = data.reviewOpen
    ? (session?.questions.find((q) => q.id === itemId) ?? session?.questions[0])
    : (session?.questions.find((q) => q.attempt && !done(q)) ??
      session?.questions.find((q) => !done(q)));
  const answered = session?.questions.filter((q) => q.answer).length ?? 0;
  const expired =
    session?.questions.filter((q) => !q.answer && q.attempt?.expired).length ??
    0;
  return (
    <div className="required-quiz">
      <div className="game-title">
        <div>
          <div className="section-label">SELESAI KAJIAN, CEK PEMAHAMAN</div>
          <h1>Kuis wajib</h1>
          <p className="muted">
            {data.reviewOpen
              ? 'Pilih judul kajian untuk melihat pembahasan.'
              : 'Pilih kuis kajian yang dibuka panitia untuk langsung mulai. Waktumu 10 detik per soal.'}
          </p>
        </div>
      </div>
      {(!current?.attempt || done(current)) && (
        <Feedback eventId={eventId} userId={userId} />
      )}
      {!data.quizzes.length && (
        <p className="game-panel">
          Belum ada kuis wajib yang dibuka. Nanti muncul di sini setelah panitia
          membuka sesi.
        </p>
      )}
      <div className="quiz-themes quiz-theme-grid">
        {data.quizzes.map((s) => (
          <button
            className={`quiz-theme ${session?.id === s.id ? 'chosen' : ''}`}
            aria-pressed={session?.id === s.id}
            key={s.id}
            onClick={() => {
              setQuiz(s.id);
              setItem(null);
              mutation.reset();
            }}
          >
            <strong>{s.title}</strong>
            <span>
              {s.completed}/{s.questionCount} selesai ·{' '}
              {s.completed === s.questionCount
                ? 'Kuis selesai'
                : s.state === 'open'
                  ? 'Wajib dikerjakan'
                  : 'Kuis ditutup'}
            </span>
            <span>
              Nilai pemahaman: {s.score}/{s.questionCount * 10}
            </span>
          </button>
        ))}
      </div>
      {active && active.id !== session?.id && (
        <p className="notice">
          Ada soal yang waktunya masih berjalan.{' '}
          <button
            className="secondary"
            onClick={() => {
              setQuiz(active.id);
              setItem(null);
            }}
          >
            Lanjutkan {active.title}
          </button>
        </p>
      )}
      {session && (
        <section className="game-panel quiz-play-panel">
          <h2>{session.title}</h2>
          {session.note && <p>{session.note}</p>}
          {!current?.attempt || done(current) ? (
            <p className="muted">
              {session.completed} dari {session.questionCount} soal selesai
              {answered + expired === session.completed &&
                ` · ${answered} dijawab · ${expired} kehabisan waktu`}
            </p>
          ) : null}
          {session.state === 'closed' && !data.reviewOpen && (
            <p className="notice">Panitia sudah menutup kuis ini.</p>
          )}
          {data.blockReason && session.state === 'open' && (
            <p className="notice">{blockMessages[data.blockReason]}</p>
          )}
          {mutation.error && !current && (
            <p role="alert" className="alert">
              {mutation.error.message}
            </p>
          )}
          {current && (
            <QuizQuestionCard
              key={current.id}
              question={current}
              autoStart={session.completed === 0}
              startLabel="Lanjut"
              number={session.questions.indexOf(current) + 1}
              canPlay={session.canPlay}
              pending={mutation.isPending}
              error={mutation.error?.message}
              clockOffset={data.clockOffset}
              reviewOpen={data.reviewOpen}
              start={() =>
                mutation.mutate({
                  quiz: session.id,
                  item: current.id,
                  action: 'start',
                })
              }
              send={(selected) =>
                mutation.mutate({
                  quiz: session.id,
                  item: current.id,
                  action: 'answer',
                  selected,
                })
              }
              expired={() => void query.refetch()}
            />
          )}
          {data.reviewOpen && current && (
            <div>
              <button
                className="secondary"
                disabled={session.questions.indexOf(current) === 0}
                onClick={() =>
                  setItem(
                    session.questions[session.questions.indexOf(current) - 1]
                      .id,
                  )
                }
              >
                Pembahasan sebelumnya
              </button>{' '}
              <button
                className="secondary"
                disabled={
                  session.questions.indexOf(current) ===
                  session.questions.length - 1
                }
                onClick={() =>
                  setItem(
                    session.questions[session.questions.indexOf(current) + 1]
                      .id,
                  )
                }
              >
                Pembahasan berikutnya
              </button>
            </div>
          )}
          {session.completed === session.questionCount && (
            <p className="game-success" role="status">
              Kuis wajib ini sudah kamu kerjakan. Makasih! Nilai pemahamanmu{' '}
              {session.score}/{session.questionCount * 10}.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
