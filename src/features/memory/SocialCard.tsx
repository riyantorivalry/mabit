import { useEffect, useState } from 'react';
import type { Book } from './api';
import { createStory, storyHeadlines } from './story';
export default function SocialCard({ book }: { book: Book }) {
  const [photo, setPhoto] = useState(''),
    [headline, setHeadline] = useState(storyHeadlines[0]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [card, setCard] = useState<{ url: string; file: File } | null>(null);
  useEffect(
    () => () => {
      if (card) URL.revokeObjectURL(card.url);
    },
    [card],
  );
  if (!book.unlocked) return null;
  const generate = async () => {
    setBusy(true);
    setError('');
    try {
      const blob = await createStory(book, photo, headline);
      setCard({
        url: URL.createObjectURL(blob),
        file: new File([blob], 'kenangan-mabit-story.png', {
          type: 'image/png',
        }),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kartu belum bisa dibuat.');
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    if (!card) return;
    try {
      if (navigator.canShare?.({ files: [card.file] }))
        await navigator.share({ files: [card.file], title: 'Kenangan Mabit' });
      else
        setError(
          'Simpan gambarnya dulu, lalu unggah lewat Status WA atau Story IG.',
        );
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setError(
          'Belum bisa dibagikan langsung. Pakai Simpan gambar Story, ya.',
        );
    }
  };
  return (
    <section className="game-panel social-card">
      <div className="section-label">CERITAMU LAYAK DISIMPAN</div>
      <h2>Bawa pulang ceritanya.</h2>
      <p>
        Kartu vertikal 1080 × 1920, pas buat Status WA dan Story IG. Foto
        profil, foto kelompok atau kegiatan, serta pencapaianmu jadi satu frame.
      </p>
      <div className="social-options">
        <label className="field">
          Kalimat di frame
          <select
            value={headline}
            onChange={(e) => {
              setHeadline(e.target.value);
              setCard(null);
            }}
          >
            {storyHeadlines.map((s) => (
              <option key={s} value={s}>
                {s.replace('\n', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Foto utama
          <select
            value={photo}
            onChange={(e) => {
              setPhoto(e.target.value);
              setCard(null);
            }}
          >
            <option value="">Otomatis: foto kelompok</option>
            {book.photos
              .filter((p) => p.image)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.caption ||
                    {
                      portrait: 'Foto pribadi',
                      group: 'Foto kelompok',
                      activity: 'Kegiatan bersama',
                      personal_activity: 'Kegiatanku',
                    }[p.kind]}
                </option>
              ))}
          </select>
        </label>
      </div>
      <button
        className="primary"
        disabled={busy}
        onClick={() => void generate()}
      >
        {busy ? 'Membuat frame…' : 'Buat kartu Story'}
      </button>
      {card && (
        <>
          <img
            className="social-preview"
            src={card.url}
            alt="Pratinjau kartu kenangan untuk Story"
          />
          <div className="social-actions">
            <a
              className="primary"
              href={card.url}
              download="kenangan-mabit-story.png"
            >
              Simpan gambar Story
            </a>
            <button className="secondary" onClick={() => void share()}>
              Bagikan gambar
            </button>
          </div>
          <p className="muted">
            Kartu ini memuat foto dan pencapaianmu, tanpa nomor HP, kode tiket,
            atau catatan pribadi teman. Pastikan teman dalam foto setuju sebelum
            kamu mengunggahnya.
          </p>
        </>
      )}
      {error && <p role="status">{error}</p>}
    </section>
  );
}
