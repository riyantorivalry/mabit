import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { loadMemory } from './api';
import { PhotoUpload } from './PhotoUpload';
export default function MissionPhotos({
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
  if (query.isPending) return <p role="status">Menyiapkan foto Misi 1…</p>;
  if (query.error || !query.data)
    return (
      <p role="alert">
        Foto belum bisa dimuat.{' '}
        <button className="secondary" onClick={() => void query.refetch()}>
          Coba lagi
        </button>
      </p>
    );
  const data = query.data,
    portrait = data.photos.find((p) => p.kind === 'portrait'),
    group = data.photos.find((p) => p.kind === 'group');
  return (
    <section className="mission-photos">
      <h3>Kenalan dulu, foto bareng juga!</h3>
      <p>
        Isi foto dirimu untuk profilmu. Minta satu teman memotret kelompok
        setelah semuanya siap. Foto ini otomatis masuk ke buku dan kartu
        kenangan akhir acara.
      </p>
      <p className="muted">
        Foto pribadi diunggah lewat akun masing-masing. Pengirim jawaban
        kelompok bisa memilih jenis Foto kelompok. Panitia juga bisa membantu.
        Foto disimpan untuk profil dan buku kenangan. Unggah foto belum mengirim
        jawaban misi. Untuk Sesi 1, pengirim kelompok tetap mengisi tiga
        kesamaan dan anggota yang ikut, lalu menekan Kirim jawaban di halaman
        misi. Foto tidak wajib untuk mendapatkan poin misi.
      </p>
      <div className="mission-photo-preview">
        {portrait?.image && (
          <figure>
            <img src={portrait.image} alt="Foto profilmu" />
            <figcaption>Foto profilmu</figcaption>
          </figure>
        )}
        {group?.image && (
          <figure>
            <img src={group.image} alt="Foto kelompokmu" />
            <figcaption>Foto kelompokmu</figcaption>
          </figure>
        )}
      </div>
      <PhotoUpload eventId={eventId} userId={userId} data={data} />
    </section>
  );
}
