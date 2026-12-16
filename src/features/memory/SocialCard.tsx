import { useEffect, useId, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import type { Book } from './api';
import { createStory, storyHeadlines } from './story';

const fileName = 'kenangan-mabit-story.png';
const photoLabels: Record<string, string> = {
  portrait: 'Foto pribadi',
  group: 'Foto kelompok',
  activity: 'Kegiatan bersama',
  personal_activity: 'Kegiatanku',
};

export default function SocialCard({ book }: { book: Book }) {
  const titleId = useId();
  const [photo, setPhoto] = useState('');
  const [headline, setHeadline] = useState(storyHeadlines[0]);
  const [retry, setRetry] = useState(0);
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  const [error, setError] = useState('');
  const [shareMessage, setShareMessage] = useState('');

  useEffect(() => {
    if (!book.unlocked || !book.identity) return;
    let canceled = false;
    let url: string | undefined;
    setCard(null);
    setError('');
    setShareMessage('');
    void createStory(book, photo, headline).then(
      (blob) => {
        if (canceled) return;
        url = URL.createObjectURL(blob);
        setCard({
          url,
          file: new File([blob], fileName, { type: 'image/png' }),
        });
      },
      (cause: unknown) => {
        if (!canceled)
          setError(
            cause instanceof Error ? cause.message : 'Kartu belum bisa dibuat.',
          );
      },
    );
    return () => {
      canceled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [book, photo, headline, retry]);

  if (!book.unlocked || !book.identity) return null;
  const photos = book.photos.filter((p) => p.image);
  const canShare =
    card &&
    typeof navigator.share === 'function' &&
    navigator.canShare?.({ files: [card.file] });

  const share = async () => {
    if (!card) return;
    setShareMessage('');
    try {
      await navigator.share({ files: [card.file], title: 'Kenangan Mabit' });
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === 'AbortError'))
        setShareMessage(
          'Pakai Unduh PNG, lalu unggah lewat Status WA atau Story IG.',
        );
    }
  };

  return (
    <section className="social-card" aria-labelledby={titleId}>
      <div className="social-options">
        <h2 id={titleId}>Kenangan buat Story</h2>
        <p>
          Siap untuk Status WA atau Story IG. Pilih foto dan kalimat yang paling
          kamu suka.
        </p>
        {photos.length > 0 && (
          <label className="field">
            Foto utama
            <select
              value={photos.some((p) => p.id === photo) ? photo : ''}
              onChange={(e) => setPhoto(e.target.value)}
            >
              <option value="">Pilih otomatis</option>
              {photos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.caption || photoLabels[p.kind] || 'Foto kenangan'}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          Kalimat di Story
          <select
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          >
            {storyHeadlines.map((line) => (
              <option key={line} value={line}>
                {line.replace('\n', ' ')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <figure className="social-output">
        <div className="social-stage" aria-busy={!card && !error}>
          {card ? (
            <img
              className="social-preview"
              src={card.url}
              alt="Pratinjau kartu kenangan untuk Story"
            />
          ) : error ? (
            <div className="social-placeholder">
              <p role="alert">{error}</p>
              <button
                type="button"
                className="secondary"
                onClick={() => setRetry((count) => count + 1)}
              >
                Coba lagi
              </button>
            </div>
          ) : (
            <p className="social-placeholder" role="status">
              Menyiapkan Story…
            </p>
          )}
        </div>
        <figcaption>PNG · 1080 × 1920</figcaption>
      </figure>
      <div className="social-actions">
        {card && (
          <>
            <a className="primary" href={card.url} download={fileName}>
              <Download size={17} aria-hidden="true" /> Unduh PNG
            </a>
            {canShare && (
              <button
                type="button"
                className="secondary"
                onClick={() => void share()}
              >
                <Share2 size={17} aria-hidden="true" /> Bagikan
              </button>
            )}
          </>
        )}
        {shareMessage && <p role="status">{shareMessage}</p>}
      </div>
    </section>
  );
}
