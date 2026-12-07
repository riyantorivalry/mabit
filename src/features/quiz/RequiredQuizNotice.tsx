import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { loadRequired } from './requiredApi';
export default function RequiredQuizNotice({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const { slug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat' } =
    useParams();
  const query = useQuery({
    queryKey: ['required-quiz', 'participant', userId, eventId],
    queryFn: () => loadRequired(supabase!, eventId),
    retry: false,
    refetchInterval: 10000,
  });
  const pending =
    query.data?.quizzes.filter(
      (s) => s.state === 'open' && s.completed < s.questionCount,
    ) ?? [];
  return pending.length && !query.data?.reviewOpen ? (
    <p className="notice" role="status">
      <strong>{pending.length} kuis wajib belum selesai.</strong>{' '}
      {pending.map((s) => s.title).join(', ')}.{' '}
      <Link className="text-button" to={`/e/${slug}/required-quiz`}>
        Kerjakan kuis wajib
      </Link>
    </p>
  ) : null;
}
