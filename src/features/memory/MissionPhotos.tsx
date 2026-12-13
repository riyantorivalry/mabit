import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { loadMemory } from './api';
import { PhotoUpload } from './PhotoUpload';
export default function MissionPhotos({
  eventId,
  userId,
  allowGroup = true,
}: {
  eventId: string;
  userId: string;
  allowGroup?: boolean;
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
  const data = allowGroup
      ? query.data
      : {
          ...query.data,
          photoContext: undefined,
          photos: query.data.photos.filter((photo) => photo.kind !== 'group'),
        },
    portrait = data.photos.find((p) => p.kind === 'portrait'),
    group = data.photos.find((p) => p.kind === 'group');
  return (
    <section className="mission-photos">
      <p>Tambahkan foto untuk profil dan Buku Kenanganmu.</p>
      {allowGroup && data.photoContext?.canUploadGroup && (
        <p className="muted">
          Pengirim jawaban kelompok juga bisa mengunggah foto kelompok di sini.
        </p>
      )}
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
