import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  invitationRoles,
  staffRoleNames,
  type InvitationRole,
} from '../../../shared/staff-invitation';
import { staffClient } from './api';
import {
  invitationRows,
  invokeInvitation,
  issuedInvitation,
} from './invitationApi';

type Invite = { nickname: string; phone: string; role: InvitationRole };
const statusNames = {
  pending: 'Menunggu diterima',
  accepted: 'Diterima',
  expired: 'Kedaluwarsa',
  revoked: 'Dibatalkan',
};
const formatExpiry = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});

export default function StaffInvitations({
  eventId,
  userId,
  eventTitle,
}: {
  eventId: string;
  userId: string;
  eventTitle: string;
}) {
  const cache = useQueryClient();
  const key = ['staff-invitations', userId, eventId];
  const [nickname, setNickname] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<InvitationRole>('facilitator');
  const list = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await staffClient!.rpc('list_staff_invitations', {
        p_event: eventId,
      });
      if (error)
        throw Error(
          error.message.includes('FORBIDDEN')
            ? 'Hanya admin acara yang bisa mengelola undangan.'
            : 'Daftar undangan belum bisa dimuat.',
        );
      return invitationRows.parse(data);
    },
    refetchInterval: 15000,
    retry: false,
  });
  const issue = useMutation({
    gcTime: 0,
    mutationFn: (invite: Invite) =>
      invokeInvitation(issuedInvitation, {
        action: 'issue',
        eventId,
        ...invite,
      }),
    onSuccess: () => void cache.invalidateQueries({ queryKey: key }),
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await staffClient!.rpc('revoke_staff_invitation', {
        p_event: eventId,
        p_invitation: id,
      });
      if (error) throw Error('Undangan belum bisa dibatalkan. Coba lagi, ya.');
    },
    onSuccess: (_result, id) => {
      if (issue.data?.id === id) issue.reset();
      void cache.invalidateQueries({ queryKey: key });
    },
  });
  const share = issue.data &&
    issue.variables && {
      url: `${window.location.origin}/undangan-panitia#${issue.data.token}`,
      phone: issue.data.phone,
      nickname: issue.variables.nickname,
      role: issue.variables.role,
    };
  const message =
    share &&
    `Assalamu’alaikum, ${share.nickname}! Kamu diundang jadi panitia ${eventTitle} sebagai ${staffRoleNames[share.role]}. Buka link ini untuk menyiapkan akun panitia: ${share.url}\n\nLink berlaku 48 jam. Simpan untukmu sendiri, ya.`;
  const busy = issue.isPending || revoke.isPending;

  if (list.isPending) return <p role="status">Memuat undangan panitia…</p>;
  if (list.isError)
    return (
      <div className="game-panel">
        <p role="alert">{list.error.message}</p>
        <button
          type="button"
          className="secondary"
          onClick={() => void list.refetch()}
        >
          Coba lagi
        </button>
      </div>
    );

  return (
    <section className="game-panel staff-invitations">
      <h2>Undangan Panitia</h2>
      <p>Undang panitia untuk {eventTitle} lewat WhatsApp.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) issue.mutate({ nickname: nickname.trim(), phone, role });
        }}
      >
        <div className="fields-grid">
          <label className="field">
            Nama panggilan
            <input
              required
              minLength={2}
              maxLength={40}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
          </label>
          <label className="field">
            Nomor HP WhatsApp
            <input
              type="tel"
              autoComplete="tel"
              required
              maxLength={40}
              placeholder="Contoh 081234567890"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <label className="field">
            Peran
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as InvitationRole)}
            >
              {invitationRoles.map((option) => (
                <option value={option} key={option}>
                  {staffRoleNames[option]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="primary" disabled={busy}>
          {issue.isPending ? 'Membuat undangan…' : 'Buat undangan'}
        </button>
      </form>
      {issue.error && <p role="alert">{issue.error.message}</p>}
      {revoke.error && <p role="alert">{revoke.error.message}</p>}
      {share && message && (
        <div className="invitation-share" aria-label="Kirim undangan">
          <p>
            <strong>{share.nickname}</strong> · {share.phone}
          </p>
          <label className="field">
            Pratinjau pesan
            <textarea rows={4} readOnly value={message} />
          </label>
          <a
            className="primary"
            target="_blank"
            rel="noreferrer"
            href={`https://wa.me/${share.phone.slice(1)}?text=${encodeURIComponent(message)}`}
          >
            Buka WhatsApp
          </a>
          <p className="muted">Tekan Kirim di WhatsApp setelah chat terbuka.</p>
        </div>
      )}
      <h3>Riwayat undangan</h3>
      {list.data.length === 0 ? (
        <p className="muted">Belum ada undangan.</p>
      ) : (
        <ul className="invitation-list" role="list">
          {list.data.map((invite) => (
            <li key={invite.id}>
              <div>
                <strong>{invite.nickname}</strong>
                <p>
                  {invite.phone} · {staffRoleNames[invite.role]}
                </p>
                <p>
                  {statusNames[invite.status]}
                  {invite.status === 'pending' &&
                    ` · Berlaku sampai ${formatExpiry.format(new Date(invite.expiresAt))} WIB`}
                </p>
              </div>
              {invite.status !== 'accepted' && (
                <div className="invitation-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => issue.mutate(invite)}
                  >
                    Buat link baru
                  </button>
                  {invite.status === 'pending' && (
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => revoke.mutate(invite.id)}
                    >
                      Batalkan undangan
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
