import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { z } from 'zod';
import './memory.css';
export default function ProfilePhoto({
  eventId,
  userId,
}: {
  eventId: string;
  userId: string;
}) {
  const query = useQuery({
    queryKey: ['portrait', userId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase!.rpc('get_my_portrait', {
        p_event: eventId,
      });
      if (error) throw Error('Foto profil belum bisa dimuat.');
      return z.object({ image: z.string().nullable() }).nullable().parse(data);
    },
    retry: false,
    staleTime: 30000,
    refetchInterval: 60000,
  });
  const photo = query.data;
  return photo?.image ? (
    <img className="participant-avatar" src={photo.image} alt="Foto profilmu" />
  ) : null;
}
