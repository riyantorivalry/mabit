import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '../lib/supabase';
import {
  ArrowRight,
  ClipboardList,
  Compass,
  Trophy,
  Users,
} from 'lucide-react';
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
  const activity =
    query.data?.path === 'game' && !hasTeam ? undefined : query.data;
  const shortcuts = [
    { path: 'game', label: 'Misi kelompok', icon: Compass },
    { path: 'quiz', label: 'Kuis pribadi', icon: Trophy },
    { path: 'required-quiz', label: 'Kuis wajib', icon: ClipboardList },
    { path: 'friends', label: 'Tantangan Kenalan', icon: Users },
  ].filter(
    ({ path }) => path !== activity?.path && (path !== 'game' || hasTeam),
  );

  return (
    <>
      {activity && (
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
      )}
      <nav className="ticket-shortcuts" aria-label="Aktivitas peserta">
        {shortcuts.map(({ path, label, icon: Icon }) => (
          <Link key={path} to={`/e/${slug}/${path}`}>
            <Icon size={19} aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
