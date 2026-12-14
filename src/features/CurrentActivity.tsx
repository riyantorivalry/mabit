import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import { ArrowRight } from 'lucide-react';
import ParticipantNav from './ParticipantNav';
const schema = z.object({
  title: z.string(),
  description: z.string(),
  path: z.enum(['game', 'quiz', 'required-quiz']),
  action: z.string(),
});
export default function CurrentActivity({
  eventId,
  userId,
  hasTeam,
}: {
  eventId: string;
  userId: string;
  hasTeam: boolean;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const query = useQuery({
    queryKey: ['current-activity', eventId, userId],
    queryFn: async () => {
      const { data, error } = await supabase!.rpc('get_participant_activity', {
        p_event: eventId,
      });
      if (error) throw Error('Info kegiatan belum bisa diperbarui.');
      return schema.nullable().parse(data);
    },
    refetchInterval: 15000,
  });
  const activity =
    query.data?.path === 'game' && !hasTeam ? undefined : query.data;

  return (
    <>
      {activity ? (
        <section className="ticket-current">
          <div className="section-label">KEGIATAN SEKARANG</div>
          <h3>{activity.title}</h3>
          <p>{activity.description}</p>
          <Link
            className="ticket-current-link"
            to={`/e/${slug}/${activity.path}`}
          >
            {activity.path === 'quiz' ? 'Main kuis pribadi' : activity.action}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <section className="ticket-current">
          <div className="section-label">KEGIATAN SEKARANG</div>
          <p role="status">
            {query.isPending
              ? 'Mengecek kegiatan…'
              : query.isError
                ? 'Kegiatan belum bisa dimuat.'
                : 'Belum ada sesi yang dibuka.'}
          </p>
          {query.isError && (
            <button
              type="button"
              className="secondary"
              onClick={() => void query.refetch()}
            >
              Coba lagi
            </button>
          )}
        </section>
      )}
      <ParticipantNav
        slug={slug}
        ticketHome
        hasTeam={hasTeam}
        currentActivity={activity?.path}
      />
    </>
  );
}
