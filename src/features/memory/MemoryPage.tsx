import { PhotoUpload } from './PhotoUpload';
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ParticipantFeature from '../ParticipantFeature';
import { supabase } from '../../lib/supabase';
import { loadMemory, type Photo } from './api';
import './memory.css';
import SocialCard from './SocialCard';
import { eventIdentity } from '../../lib/eventIdentity';
export default function MemoryPage() {
  return (
    <ParticipantFeature title="Buku Kenangan">
      {(eventId, userId) => (
        <MemoryContent
          key={`${eventId}:${userId}`}
          eventId={eventId}
          userId={userId}
        />
      )}
    </ParticipantFeature>
  );
}
export function MemoryContent({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const query = useQuery({
    queryKey: ['memory', 'participant', userId, eventId],
    queryFn: () => loadMemory(supabase!, eventId),
    retry: false,
    refetchInterval: 15000,
  });
  const book = useRef<HTMLDivElement>(null),
    [printing, setPrinting] = useState(false),
    [error, setError] = useState('');
  if (query.isPending) return <p role="status">Menyiapkan buku kenangan…</p>;
  if (query.error || !query.data)
    return <p role="alert">{query.error?.message}</p>;
  const data = query.data,
    id = data.identity;
  const print = async () => {
    setPrinting(true);
    setError('');
    try {
      await Promise.all(
        Array.from(book.current?.querySelectorAll('img') ?? []).map((image) =>
          image.decode().catch(() => {}),
        ),
      );
      if (document.fonts) await document.fonts.ready;
      window.print();
    } catch {
      setError('Belum bisa mencetak. Coba fitur Cetak di browsermu, ya.');
    } finally {
      setPrinting(false);
    }
  };
  return (
    <div className="memory-view">
      <div className="memory-controls">
        <h1>Buku Kenangan</h1>
        <p>
          {eventIdentity}. Foto, teman baru, dan cerita baik yang bisa dibawa
          pulang.
        </p>
        {!data.unlocked && (
          <p className="notice">
            Buku lengkap dibuka setelah Pesan & Kartu Kenangan dan peringkat
            akhir diumumkan.
          </p>
        )}
        {data.unlocked && (
          <>
            {id && (
              <a className="secondary" href="#isi-buku-kenangan">
                Baca buku
              </a>
            )}
            <button
              className="primary"
              onClick={() => void print()}
              disabled={printing}
            >
              {printing ? 'Menyiapkan PDF…' : 'Cetak atau simpan PDF'}
            </button>
            <p className="muted">
              Pada jendela cetak, pilih “Simpan sebagai PDF”. Fotomu sudah
              dimasukkan ke dalam buku.
            </p>
            <details className="game-panel">
              <summary>Buat Story</summary>
              <SocialCard book={data} />
            </details>
          </>
        )}
        <PhotoUpload eventId={eventId} userId={userId} data={data} />
        {error && <p role="alert">{error}</p>}
      </div>
      {data.unlocked && id && (
        <div
          className="memory-book"
          id="isi-buku-kenangan"
          tabIndex={-1}
          ref={book}
        >
          <section className="memory-page memory-cover">
            <div className="section-label">JEJAK SAHABAT · BUKU KENANGAN</div>
            <h1>
              Semalam bareng.
              <br />
              Kenangannya panjang.
            </h1>
            <PhotoView
              photo={data.photos.find((p) => p.kind === 'portrait')}
              label="Foto pribadimu"
            />
            <h2>{id.name}</h2>
            <p>{id.eventTitle}</p>
            <p>
              {id.date
                ? new Date(id.date).toLocaleDateString('id-ID', {
                    timeZone: 'Asia/Jakarta',
                    dateStyle: 'long',
                  })
                : 'Mabit pemuda'}
            </p>
            <p className="memory-prose">{data.settings.intro}</p>
          </section>
          <section className="memory-page">
            <div className="section-label">LANGKAH KECILMU</div>
            <h2>Perjalanan yang kamu ikuti.</h2>
            <div className="memory-ranks">
              <div>
                <span>Peringkat kuis pribadi</span>
                <strong>
                  {id.quizRank ? `#${id.quizRank}` : 'Belum ada peringkat'}
                </strong>
                <small>{id.quizScore} poin</small>
              </div>
              <div>
                <span>Tantangan Kenalan</span>
                <strong>
                  {id.friendRank ? `#${id.friendRank}` : 'Belum ada peringkat'}
                </strong>
                <small>{id.friendCount} teman</small>
              </div>
              <div>
                <span>Peringkat kelompok</span>
                <strong>
                  {id.teamRank ? `#${id.teamRank}` : 'Belum ada kelompok'}
                </strong>
                <small>{id.teamScore ?? 0} Lentera</small>
              </div>
            </div>
            <h3>{id.teamName ?? 'Sahabat Jejak Sahabat'}</h3>
            <PhotoView
              photo={data.photos.find((p) => p.kind === 'group')}
              label="Foto kelompokmu"
            />
            <p className="memory-prose">{data.settings.activities}</p>
            <p className="muted">
              Peringkat adalah catatan permainan, bukan ukuran kualitas ibadah
              atau nilai dirimu.
            </p>
          </section>
          <section className="memory-page">
            <div className="section-label">CERITA DALAM FOTO</div>
            <h2>Momen yang ingin disimpan.</h2>
            <div className="memory-gallery">
              {data.photos
                .filter(
                  (p) =>
                    p.kind === 'personal_activity' || p.kind === 'activity',
                )
                .map((p) => (
                  <figure key={p.id}>
                    <img src={p.image!} alt={p.caption || 'Kegiatan mabit'} />
                    <figcaption>{p.caption}</figcaption>
                  </figure>
                ))}
            </div>
            {!data.photos.some(
              (p) => p.kind === 'activity' || p.kind === 'personal_activity',
            ) && (
              <p>
                Foto kegiatan belum ditambahkan. Kamu bisa melengkapinya lewat
                unggah foto, atau menunggu foto dari panitia.
              </p>
            )}
            <h2>Yang kita bawa pulang.</h2>
            <p className="memory-prose">{data.settings.meaning}</p>
          </section>
          {data.friends.length > 0 && (
            <section className="memory-page">
              <div className="section-label">SAHABAT BARU</div>
              <h2>Orang-orang yang kamu kenal.</h2>
              {data.friends.map((f, i) => (
                <article className="memory-friend" key={i}>
                  <h3>{f.nickname}</h3>
                  <p>
                    {f.origin} · Hobi: {f.hobby}
                  </p>
                  <p>Suka: {f.likes}</p>
                  <p>Tidak suka: {f.dislikes}</p>
                </article>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
function PhotoView({
  photo,
  label,
}: {
  photo: Photo | undefined;
  label: string;
}) {
  return photo?.image ? (
    <figure>
      <img src={photo.image} alt={photo.caption || label} />
      {photo.caption && <figcaption>{photo.caption}</figcaption>}
    </figure>
  ) : (
    <div className="memory-photo-placeholder">{label} belum ditambahkan.</div>
  );
}
