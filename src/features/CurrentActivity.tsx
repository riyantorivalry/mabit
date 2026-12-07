import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
const schema = z.object({
  title: z.string(),
  description: z.string(),
  path: z.enum(['game', 'quiz', 'required-quiz']),
  action: z.string(),
});
export default function CurrentActivity({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { slug } = useParams();
  const query = useQuery({
    queryKey: ['current-activity', eventId, userId],
    queryFn: async () => {
      const { data, error } = await supabase!.rpc('get_participant_activity', {
        p_event: eventId,
      });
      if (error) throw Error('Info kegiatan belum bisa diperbarui.');
      return schema.parse(data);
    },
    refetchInterval: 15000,
  });
  return (
    <section className="game-panel">
      <div className="section-label">KEGIATAN SEKARANG</div>
      <h3>{query.data?.title || 'Menunggu arahan panitia'}</h3>
      <p>
        {query.data?.description ||
          'Buka misi kelompok untuk melihat panduannya.'}
      </p>
      <Link
        className="primary wide"
        to={`/e/${slug}/${query.data?.path || 'game'}`}
      >
        {query.data?.action || 'Buka misi kelompok'}
      </Link>
    </section>
  );
}
