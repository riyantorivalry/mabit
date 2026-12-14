import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, RefreshCw } from 'lucide-react';
import { staffClient } from '../staff/api';
import { GameError } from '../game/GameShared';
import {
  loadQuiz,
  manageQuiz,
  setQuizRanking,
  type QuizEdit,
  type QuizQuestion,
  type QuizTheme,
} from './api';
import { blockMessages } from './QuizContent';
import CenteredDialog from '../CenteredDialog';
import '../game/game.css';
import './quiz.css';

export default function QuizAdmin({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const cache = useQueryClient(),
    queryKey = ['quiz', 'admin', userId, eventId];
  const questionPanel = useRef<HTMLElement>(null);
  const query = useQuery({
    queryKey,
    queryFn: () => loadQuiz(staffClient!, eventId, true),
    retry: false,
    refetchInterval: 5000,
  });
  const [revealVersion, setRevealVersion] = useState<number | null>(null);
  const [theme, setTheme] = useState<QuizTheme | null>(null),
    [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [filter, setFilter] = useState('all'),
    [epoch, setEpoch] = useState(0),
    [notice, setNotice] = useState('');
  const mutation = useMutation({
    mutationFn: (edit: QuizEdit) => manageQuiz(staffClient!, eventId, edit),
    onSuccess: async () => {
      setNotice(
        'Kuis sudah disimpan. Soal yang ditampilkan langsung bisa dikerjakan peserta.',
      );
      setQuestion(null);
      setTheme(null);
      setEpoch((n) => n + 1);
      await cache.invalidateQueries({ queryKey });
    },
  });
  const ranking = useMutation({
    mutationFn: ({
      action,
      version,
    }: {
      action: 'hide' | 'reveal';
      version: number;
    }) => setQuizRanking(staffClient!, eventId, action, version),
    onSuccess: async () => {
      setNotice('Pengaturan peringkat sudah disimpan.');
      await cache.invalidateQueries({ queryKey });
    },
    onError: async () => {
      await cache.invalidateQueries({ queryKey });
    },
  });
  if (query.isPending) return <p role="status">Memuat kuis…</p>;
  if (query.error || !query.data)
    return (
      <GameError
        message={query.error?.message || 'Kuis belum tersedia.'}
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data;
  const reset = () => {
    setQuestion(null);
    setTheme(null);
    setEpoch((n) => n + 1);
    mutation.reset();
    setNotice('');
  };
  return (
    <div className="quiz-admin">
      <div className="section-toolbar">
        <div>
          <div className="section-label">KUIS PRIBADI</div>
          <h2>Bikin soal seru buat peserta.</h2>
          <p className="muted">
            Benar +10 poin. Tiap peserta hanya mendapat skor sekali untuk tiap
            soal. Skor ini terpisah dari Lentera.
          </p>
        </div>
        <button
          className="secondary"
          disabled={mutation.isPending || query.isFetching}
          onClick={() => {
            reset();
            void query.refetch();
          }}
        >
          <RefreshCw size={16} /> Muat ulang kuis
        </button>
      </div>
      {notice && (
        <p className="game-success" role="status">
          {notice}
        </p>
      )}
      {(mutation.error || ranking.error) && (
        <p className="alert" role="alert">
          {mutation.error?.message || ranking.error?.message}
        </p>
      )}
      <section className="game-panel">
        <h2>Status kuis</h2>
        <p className="muted">
          {data.canPlay
            ? 'Tiap soal punya waktu 10 detik. Kelompok yang selesai misi bisa kuis dengan sisa waktunya, tanpa menunggu kelompok lain. Kuis berhenti lagi saat sesi misi kelompok itu dibuka atau mode hening aktif.'
            : blockMessages[data.blockReason ?? 'closed']}
        </p>
      </section>
      <section className="game-panel">
        <h2>Peringkat di proyektor</h2>
        <p>
          {data.rankingState === 'hidden'
            ? 'Peringkat disembunyikan'
            : data.rankingState === 'revealed'
              ? 'Peringkat akhir sudah diumumkan'
              : 'Peringkat sementara tampil di proyektor'}
        </p>
        <p className="muted">
          Sembunyikan peringkat menjelang penutupan. Saat puzzle penutup
          dimulai, peringkat juga disembunyikan otomatis. Umumkan hasil saat
          acara akhir: kuis ditutup dan peringkat akhir dikunci. Jawaban benar
          dan pembahasan peserta juga baru dibuka saat itu.
        </p>
        {data.rankingState === 'live' && (
          <button
            className="secondary"
            disabled={ranking.isPending}
            onClick={() =>
              ranking.mutate({ action: 'hide', version: data.rankingVersion })
            }
          >
            Sembunyikan peringkat
          </button>
        )}
        {data.rankingState === 'hidden' && (
          <button
            className="primary"
            disabled={ranking.isPending}
            onClick={() => setRevealVersion(data.rankingVersion)}
          >
            Umumkan dan kunci hasil
          </button>
        )}
        {revealVersion !== null && (
          <CenteredDialog
            title="Umumkan dan kunci hasil kuis pribadi"
            onClose={() => setRevealVersion(null)}
          >
            <p>
              Kuis ditutup, termasuk soal yang sedang berjalan. Hasil akhir
              tampil di proyektor dan pembahasan terbuka untuk peserta.
            </p>
            <p>Setelah diumumkan, skor dan peringkat akhir terkunci.</p>
            <div className="toolbar-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setRevealVersion(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="primary"
                disabled={ranking.isPending}
                onClick={() => {
                  ranking.mutate({ action: 'reveal', version: revealVersion });
                  setRevealVersion(null);
                }}
              >
                Umumkan dan kunci hasil
              </button>
            </div>
          </CenteredDialog>
        )}
      </section>
      <h2>Bank soal</h2>
      <div className="quiz-admin-layout">
        <section className="game-panel">
          <div className="game-title">
            <h3>Tema acara</h3>
            {theme && (
              <button
                className="text-button"
                disabled={mutation.isPending}
                onClick={reset}
              >
                Batal
              </button>
            )}
          </div>
          {theme ? (
            <ThemeEditor
              key={`theme-${theme?.id ?? 'new'}-${epoch}`}
              theme={theme}
              pending={mutation.isPending}
              send={(edit) => mutation.mutate(edit)}
            />
          ) : (
            <p className="muted">
              Pakai lima tema yang sudah ada. Pilih tema untuk mengatur
              keterangannya; soal baru tetap masuk ke salah satu tema ini.
            </p>
          )}
          <div className="quiz-admin-themes">
            {data.themes.map((t) => (
              <button
                key={t.id}
                className="secondary"
                disabled={mutation.isPending}
                onClick={() => {
                  setTheme(t);
                  mutation.reset();
                  setNotice('');
                }}
              >
                <BookOpen size={15} />
                <span>
                  {t.title}
                  <small>{t.published ? 'Ditampilkan' : 'Disembunyikan'}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="game-panel" ref={questionPanel}>
          <div className="game-title">
            <h3>{question ? 'Ubah soal' : 'Tambah soal'}</h3>
            {question && (
              <button
                className="text-button"
                disabled={mutation.isPending}
                onClick={reset}
              >
                Batal
              </button>
            )}
          </div>
          {data.themes.length ? (
            <QuestionEditor
              key={`question-${question?.id ?? 'new'}-${epoch}`}
              question={question}
              themes={data.themes}
              pending={mutation.isPending}
              defaultTheme={filter !== 'all' ? filter : data.themes[0].id}
              send={(edit) => mutation.mutate(edit)}
            />
          ) : (
            <p>Buat tema dulu, lalu tambahkan soalnya di sini.</p>
          )}
        </section>
      </div>
      <section className="game-panel">
        <div className="game-title">
          <h2>Bank soal ({data.questions.length})</h2>
          <button
            className="secondary"
            disabled={mutation.isPending}
            onClick={() => {
              reset();
              questionPanel.current?.scrollIntoView({
                block: 'start',
                behavior: 'smooth',
              });
            }}
          >
            <Plus size={16} /> Soal baru
          </button>
        </div>
        <label className="field">
          Lihat tema
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Semua tema</option>
            {data.themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Soal tampil kalau tema dan soalnya sama-sama ditampilkan.
          Menyembunyikan soal tidak menghapus skor yang sudah masuk. Soal yang
          sudah dibuka hanya bisa disembunyikan agar hasil peserta tetap adil.
        </p>
        <div className="quiz-bank">
          {data.questions
            .filter((q) => filter === 'all' || q.themeId === filter)
            .map((q) => (
              <article key={q.id}>
                <div>
                  <small>
                    {data.themes.find((t) => t.id === q.themeId)?.title} ·{' '}
                    {q.published ? 'Ditampilkan' : 'Disembunyikan'}
                    {q.hasAnswers ? ' · Sudah dibuka peserta' : ''}
                  </small>
                  <h3>{q.prompt}</h3>
                  <p>
                    Jawaban: {String.fromCharCode(65 + (q.correctIndex ?? 0))}.{' '}
                    {q.options[q.correctIndex ?? 0]}
                  </p>
                </div>
                <button
                  className="secondary"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setQuestion(q);
                    mutation.reset();
                    setNotice('');
                    questionPanel.current?.scrollIntoView({
                      block: 'start',
                      behavior: 'smooth',
                    });
                  }}
                >
                  Ubah soal
                </button>
              </article>
            ))}
        </div>
        {!data.questions.length && (
          <p>Belum ada soal. Yuk, buat soal pertama!</p>
        )}
      </section>
    </div>
  );
}

export function ThemeEditor({
  theme,
  pending,
  send,
}: {
  theme: QuizTheme | null;
  pending: boolean;
  send: (edit: QuizEdit) => void;
}) {
  const [title, setTitle] = useState(theme?.title ?? ''),
    [description, setDescription] = useState(theme?.description ?? ''),
    [published, setPublished] = useState(theme?.published ?? false);
  return (
    <form
      className="quiz-editor"
      onSubmit={(e) => {
        e.preventDefault();
        send({
          action: 'theme',
          id: theme?.id ?? null,
          version: theme?.version ?? 0,
          payload: { title, description, published },
        });
      }}
    >
      <fieldset disabled={pending}>
        <label className="field">
          Nama tema
          <input
            readOnly={!!theme}
            required
            minLength={3}
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Kenal sahabat Nabi"
          />
        </label>
        <label className="field">
          Cerita singkat tema (boleh kosong)
          <textarea
            maxLength={500}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="consent">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
          />
          Tampilkan tema ke peserta
        </label>
        <button className="secondary" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan tema'}
        </button>
      </fieldset>
    </form>
  );
}

export function QuestionEditor({
  question: q,
  themes,
  defaultTheme,
  pending,
  send,
}: {
  question: QuizQuestion | null;
  themes: QuizTheme[];
  defaultTheme: string;
  pending: boolean;
  send: (edit: QuizEdit) => void;
}) {
  const [themeId, setThemeId] = useState(q?.themeId ?? defaultTheme),
    [prompt, setPrompt] = useState(q?.prompt ?? '');
  const [options, setOptions] = useState(q?.options ?? ['', '', '', '']),
    [correctIndex, setCorrect] = useState(q?.correctIndex ?? 0);
  const [explanation, setExplanation] = useState(q?.explanation ?? ''),
    [source, setSource] = useState(q?.source ?? '');
  const [published, setPublished] = useState(q?.published ?? false),
    [error, setError] = useState('');
  const [themeFit, setThemeFit] = useState(false),
    [sourceChecked, setSourceChecked] = useState(false);
  return (
    <form
      className="quiz-editor"
      onSubmit={(e) => {
        e.preventDefault();
        if (new Set(options.map((s) => s.trim().toLowerCase())).size !== 4) {
          setError('Isi empat pilihan yang berbeda, ya.');
          return;
        }
        setError('');
        send({
          action: 'question',
          id: q?.id ?? null,
          version: q?.version ?? 0,
          payload: {
            themeId,
            prompt,
            options,
            correctIndex,
            explanation,
            source,
            published,
            themeFit,
            sourceChecked,
          },
        });
      }}
    >
      {q?.hasAnswers && (
        <p className="notice">
          Soal ini sudah dibuka atau dijawab peserta. Isinya tidak bisa diubah
          lagi. Kamu masih bisa menyembunyikannya lewat pilihan di bawah.
        </p>
      )}
      <fieldset disabled={pending || !!q?.hasAnswers}>
        <label className="field">
          Tema soal
          <select
            required
            value={themeId}
            onChange={(e) => setThemeId(e.target.value)}
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
                {t.published ? '' : ' (disembunyikan)'}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Pertanyaan
          <textarea
            required
            minLength={5}
            maxLength={1000}
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </label>
        <div className="fields-grid">
          {options.map((option, i) => (
            <label key={i} className="field">
              Pilihan {String.fromCharCode(65 + i)}
              <input
                required
                maxLength={300}
                value={option}
                onChange={(e) =>
                  setOptions(
                    options.map((o, index) =>
                      index === i ? e.target.value : o,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        <label className="field">
          Jawaban yang benar
          <select
            value={correctIndex}
            onChange={(e) => setCorrect(Number(e.target.value))}
          >
            {options.map((_o, i) => (
              <option key={i} value={i}>
                Pilihan {String.fromCharCode(65 + i)}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Pilihan jawaban peserta diacak. Hindari rujukan seperti “jawaban A”
          atau “semua jawaban di atas”, termasuk dalam pembahasan.
        </p>
        <label className="field">
          Pembahasan
          <textarea
            required
            minLength={3}
            maxLength={1500}
            rows={3}
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            placeholder="Jelaskan kenapa jawaban ini tepat."
          />
        </label>
        <label className="field">
          Rujukan ayat / hadis / sirah dan link sumber
          <input
            required={published}
            maxLength={500}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <p className="muted">
          Utamakan trivia Al-Qur’an, hadis sahih, atau sirah yang cocok dengan
          tema. Tulis surat dan ayat atau kitab dan nomor hadis beserta link
          rujukannya. Hindari kisah populer yang belum jelas sumbernya dan
          pertanyaan ambigu.
        </p>
      </fieldset>
      <label className="consent">
        <input
          type="checkbox"
          disabled={pending}
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />
        Tampilkan soal ke peserta
      </label>
      {published && (
        <>
          <label className="consent">
            <input
              type="checkbox"
              required
              disabled={pending}
              checked={themeFit}
              onChange={(e) => setThemeFit(e.target.checked)}
            />
            Saya sudah memastikan soal sesuai tema yang dipilih.
          </label>
          <label className="consent">
            <input
              type="checkbox"
              required
              disabled={pending}
              checked={sourceChecked}
              onChange={(e) => setSourceChecked(e.target.checked)}
            />
            Saya sudah mengecek rujukan, kunci jawaban, dan kesahihan
            riwayatnya.
          </label>
        </>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={pending}>
        {pending ? 'Menyimpan…' : 'Simpan soal'}
      </button>
    </form>
  );
}
