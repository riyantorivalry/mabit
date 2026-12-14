import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffClient } from '../staff/api';
import { loadQuiz } from './api';
import { loadRequired, manageRequired } from './requiredApi';
import CenteredDialog from '../CenteredDialog';
import './quiz.css';
export default function RequiredQuizAdmin({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const cache = useQueryClient(),
    key = ['required-quiz', 'staff', userId, eventId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => loadRequired(staffClient!, eventId, true),
    retry: false,
    refetchInterval: 5000,
  });
  const bank = useQuery({
    queryKey: ['quiz', 'admin', userId, eventId],
    queryFn: () => loadQuiz(staffClient!, eventId, true),
    retry: false,
  });
  const [title, setTitle] = useState(''),
    [note, setNote] = useState(''),
    [themeId, setTheme] = useState(''),
    [count, setCount] = useState(5),
    [mode, setMode] = useState<'manual' | 'random'>('manual'),
    [selected, setSelected] = useState<string[]>([]),
    [notice, setNotice] = useState('');
  const [closeQuiz, setCloseQuiz] = useState<{
    id: string;
    title: string;
    version: number;
  } | null>(null);
  const save = useMutation({
    mutationFn: ({
      action,
      id = null,
      version = 0,
      payload = {},
    }: {
      action: 'create' | 'open' | 'close';
      id?: string | null;
      version?: number;
      payload?: Record<string, unknown>;
    }) => manageRequired(staffClient!, eventId, action, id, version, payload),
    onSuccess: async (_data, input) => {
      setNotice(
        input.action === 'create'
          ? 'Kuis disiapkan. Buka setelah sesi kajian selesai.'
          : input.action === 'open'
            ? 'Kuis wajib sudah dibuka untuk peserta.'
            : 'Kuis sudah ditutup. Hasil tetap tersimpan.',
      );
      if (input.action === 'create') {
        setTitle('');
        setNote('');
        setSelected([]);
      }
      await cache.invalidateQueries({ queryKey: ['required-quiz'] });
    },
    onError: () => cache.invalidateQueries({ queryKey: key }),
  });
  if (query.isPending || bank.isPending)
    return <p role="status">Menyiapkan kuis per sesi…</p>;
  if (query.error || bank.error || !query.data || !bank.data)
    return <p role="alert">{query.error?.message || bank.error?.message}</p>;
  const choices = bank.data.questions.filter(
    (q) => q.themeId === themeId && q.published && q.source,
  );
  const available = choices.length,
    effectiveCount = mode === 'manual' ? selected.length : count;
  return (
    <section>
      <h2>Kuis setelah kajian</h2>
      <p className="muted">
        Pilih tema sesuai materi kajian. Pilih soal yang sudah dibahas atau
        ambil acak dari bank. Soal disalin saat kuis disiapkan agar isinya
        tetap. Urutan soal dan jawaban diacak lagi per peserta. Nilai ini
        terpisah dari peringkat kuis pribadi.
      </p>
      <form
        className="game-panel quiz-editor"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            action: 'create',
            payload: {
              title,
              note,
              themeId,
              count: effectiveCount,
              ...(mode === 'manual' ? { questionIds: selected } : {}),
            },
          });
        }}
      >
        <fieldset disabled={save.isPending || query.data.reviewOpen}>
          <label className="field">
            Nama sesi kuis wajib
            <input
              required
              minLength={3}
              maxLength={100}
              placeholder="Setelah kajian adab berteman"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="field">
            Tema materi
            <select
              required
              value={themeId}
              onChange={(e) => {
                setTheme(e.target.value);
                setSelected([]);
              }}
            >
              <option value="">Pilih sesuai kajian</option>
              {bank.data.themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Cara memilih soal
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'manual' | 'random')}
            >
              <option value="manual">Pilih sesuai materi kajian</option>
              <option value="random">Ambil acak dari tema</option>
            </select>
          </label>
          {mode === 'manual' ? (
            <details open className="required-bank-picker">
              <summary>
                {selected.length} soal dipilih dari {available} soal tersedia
              </summary>
              {choices.map((q) => (
                <label key={q.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(q.id)}
                    onChange={(e) =>
                      setSelected((ids) =>
                        e.target.checked
                          ? [...ids, q.id]
                          : ids.filter((id) => id !== q.id),
                      )
                    }
                  />
                  <span>
                    {q.prompt}
                    <small>{q.source}</small>
                  </span>
                </label>
              ))}
            </details>
          ) : (
            <label className="field">
              Jumlah soal untuk sesi ini
              <input
                required
                type="number"
                min={1}
                max={available || undefined}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
              <small>
                {available} soal berujukan tersedia dalam tema ini. Jumlah ini
                untuk sesi wajib; trivia bebas tidak punya kuota per tema.
              </small>
            </label>
          )}
          <label className="field">
            Arahan peserta (boleh kosong)
            <textarea
              maxLength={500}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={
              !themeId ||
              effectiveCount < 1 ||
              available < effectiveCount ||
              save.isPending
            }
          >
            Siapkan kuis wajib
          </button>
        </fieldset>
      </form>
      {query.data.reviewOpen && (
        <p className="notice">
          Kuis sudah ditutup bersama pengumuman akhir. Hasil di bawah tetap bisa
          dilihat.
        </p>
      )}
      {notice && (
        <p role="status" className="game-success">
          {notice}
        </p>
      )}
      {save.error && (
        <p role="alert" className="alert">
          {save.error.message}
        </p>
      )}
      {query.data.quizzes.map((s) => (
        <article key={s.id} className="game-panel required-admin-session">
          <div className="game-title">
            <div>
              <h3>{s.title}</h3>
              <p className="muted">
                Materi{' '}
                {bank.data.themes.find((theme) => theme.id === s.themeId)
                  ?.title ?? s.title}
              </p>
              <p>
                {s.questionCount} soal ·{' '}
                {s.state === 'draft'
                  ? 'Belum dibuka'
                  : s.state === 'open'
                    ? 'Sedang dibuka'
                    : 'Ditutup'}
              </p>
            </div>
            {s.state !== 'closed' && (
              <button
                className={s.state === 'draft' ? 'primary' : 'secondary'}
                disabled={save.isPending || query.data.reviewOpen}
                onClick={() => {
                  if (s.state === 'open')
                    setCloseQuiz({
                      id: s.id,
                      title: s.title,
                      version: s.version,
                    });
                  else
                    save.mutate({
                      action: 'open',
                      id: s.id,
                      version: s.version,
                    });
                }}
              >
                {s.state === 'draft' ? 'Buka kuis' : 'Tutup kuis'}
              </button>
            )}
          </div>
          <p className="muted">
            {s.results.filter((p) => p.completed === s.questionCount).length}/
            {s.results.length} peserta menyelesaikan semua soal.
          </p>
          <details>
            <summary>Lihat soal kuis ini</summary>
            {s.questions.map((q, i) => (
              <div className="required-result" key={q.id}>
                <strong>
                  {i + 1}. {q.prompt}
                </strong>
                <p>
                  Kunci:{' '}
                  {q.correctIndex === null ? '—' : q.options[q.correctIndex]}
                </p>
                <p>{q.source}</p>
              </div>
            ))}
          </details>
          <details>
            <summary>Lihat progres & nilai peserta</summary>
            {s.results.map((p) => (
              <div className="required-result" key={p.participantId}>
                <strong>{p.nickname}</strong>
                <span>
                  {p.completed}/{s.questionCount} dicoba · {p.answered} jawaban
                  dikirim · {p.score}/{s.questionCount * 10} poin
                </span>
              </div>
            ))}
          </details>
        </article>
      ))}
      {closeQuiz && (
        <CenteredDialog
          title="Tutup kuis wajib"
          onClose={() => setCloseQuiz(null)}
        >
          <p>
            Pengiriman jawaban untuk <strong>{closeQuiz.title}</strong> akan
            ditutup untuk semua peserta. Jawaban yang sudah masuk tetap
            tersimpan.
          </p>
          <div className="toolbar-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setCloseQuiz(null)}
            >
              Batal
            </button>
            <button
              type="button"
              className="primary"
              disabled={save.isPending || query.data.reviewOpen}
              onClick={() => {
                save.mutate({
                  action: 'close',
                  id: closeQuiz.id,
                  version: closeQuiz.version,
                });
                setCloseQuiz(null);
              }}
            >
              Tutup pengiriman kuis
            </button>
          </div>
        </CenteredDialog>
      )}
    </section>
  );
}
