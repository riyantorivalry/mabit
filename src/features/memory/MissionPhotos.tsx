import { useParticipantMemory, MemoryLoadNotice } from './useParticipantMemory';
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
  const { query, book } = useParticipantMemory(eventId, userId);
  if (query.isPending) return <p role="status">Menyiapkan foto Misi 1…</p>;
  const loadError = <MemoryLoadNotice query={query} />;
  if (!book) return loadError;
  const data = allowGroup
      ? book
      : {
          ...book,
          photoContext: undefined,
          photos: book.photos.filter((photo) => photo.kind !== 'group'),
        },
    portrait = data.photos.find((p) => p.kind === 'portrait'),
    group = data.photos.find((p) => p.kind === 'group');
  return (
    <section className="mission-photos">
      {loadError}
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
