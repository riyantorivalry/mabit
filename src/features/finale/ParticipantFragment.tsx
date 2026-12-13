import { Link, useParams } from 'react-router-dom';
import { Sunrise } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useFinale } from './useFinale';
import './finale.css';
export default function ParticipantFragment({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const { query, mutation } = useFinale(supabase!, eventId, userId, false);
  if (query.isPending) return null;
  if (query.error || !query.data)
    return (
      <section className="game-panel">
        <p className="muted">
          Sesi penutup belum bisa dimuat. Kamu tetap bisa lanjut misi kelompok,
          ya.
        </p>
        <button className="secondary" onClick={() => void query.refetch()}>
          Muat ulang sesi penutup
        </button>
      </section>
    );
  const data = query.data,
    fragment = data.fragments[0];
  return (
    <section className="game-panel personal-fragment">
      <div className="section-label">
        <Sunrise size={18} /> PERSIAPAN SESI PENUTUP
      </div>
      {data.unlockedAt ? (
        <>
          <h2>Pesan & Kartu Kenangan sudah terbuka.</h2>
          <p>Ada kartu kenangan, lencana, dan pesan panitia buatmu.</p>
          <Link className="primary" to={`/e/${slug}/capsule`}>
            Buka kenanganku
          </Link>
        </>
      ) : data.mode === 'quiet' ? (
        <>
          <h2>Sesi penutupnya nanti, ya.</h2>
          <p className="muted">Lagi jeda dulu. Ikuti arahan panitia, ya.</p>
        </>
      ) : fragment ? (
        <>
          <h2>Satu potongan dari kelompokmu.</h2>
          {fragment.issued ? (
            <>
              <blockquote>{fragment.body}</blockquote>
              <p className="muted">
                Bawa potongan ini ke sesi penutup. Cari urutannya bareng
                perwakilan kelompok lain, yuk.
              </p>
            </>
          ) : fragment.eligible ? (
            <>
              <p>
                Lima misi selesai! Ambil potongan pesan kelompokmu untuk puzzle
                penutup.
              </p>
              <button
                className="primary"
                disabled={mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    action: 'issue',
                    version: data.version,
                    payload: { teamId: fragment.teamId },
                  })
                }
              >
                Ambil potongan kelompok
              </button>
            </>
          ) : (
            <p className="muted">
              Selesaikan lima misi untuk dapat potongan pesan. Kalau kelompokmu
              belum bisa menyelesaikannya, minta bantuan panitia untuk potongan
              cadangan, ya.
            </p>
          )}
        </>
      ) : (
        <>
          <h2>Setiap kelompok punya bagiannya.</h2>
          <p className="muted">
            Setelah misi malam selesai, kita susun puzzle bareng, ya.
          </p>
        </>
      )}
      {mutation.error && (
        <p className="alert" role="alert">
          {mutation.error.message}
        </p>
      )}
    </section>
  );
}
