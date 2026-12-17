import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { staffRoleNames } from '../../../shared/staff-invitation';
import {
  acceptedInvitation,
  invitationPreview,
  invokeInvitation,
} from './invitationApi';
import './staff.css';

export default function StaffInvitationPage() {
  const token = useLocation().hash.slice(1);
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const preview = useQuery({
    queryKey: ['staff-invitation-preview', token],
    queryFn: () =>
      invokeInvitation(invitationPreview, { action: 'preview', token }),
    enabled: /^[a-f0-9]{64}$/.test(token),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const accept = useMutation({
    gcTime: 0,
    mutationFn: async () => {
      if (!preview.data?.existing) {
        if (password !== confirm)
          throw Error('Konfirmasi kata sandi belum cocok.');
        if (new TextEncoder().encode(password).length > 72)
          throw Error(
            'Kata sandi terlalu panjang. Coba yang lebih pendek, ya.',
          );
      }
      return invokeInvitation(acceptedInvitation, {
        action: 'accept',
        token,
        password,
      });
    },
    onSuccess: () => {
      setPassword('');
      setConfirm('');
      navigate('/undangan-panitia', { replace: true });
    },
  });
  const accepted = accept.data;
  const invitation = preview.data;
  const slug = accepted && encodeURIComponent(accepted.slug);
  const destination =
    accepted?.role === 'display'
      ? 'display'
      : accepted?.role === 'admin'
        ? 'staff'
        : 'reviews';

  return (
    <div className="staff-shell">
      <main className="staff-main">
        <section className="staff-gate login-card">
          <div className="section-label">JEJAK SAHABAT</div>
          {accepted ? (
            <>
              <h1>Undangan diterima</h1>
              <p>
                Akunmu siap. Masuk dengan nomor HP {accepted.phone} dan kata
                sandimu.
              </p>
              <Link
                className="primary"
                to={`/e/${slug}/${destination}?login=phone`}
              >
                {destination === 'display'
                  ? 'Masuk ke layar proyektor'
                  : 'Masuk ke Ruang Panitia'}
              </Link>
            </>
          ) : invitation ? (
            <>
              <h1>Undangan Panitia</h1>
              <p>
                Hai, <strong>{invitation.nickname}</strong>! Kamu diundang
                sebagai <strong>{staffRoleNames[invitation.role]}</strong> untuk{' '}
                {invitation.title}.
              </p>
              <p>Nomor HP {invitation.phoneHint}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!accept.isPending) accept.mutate();
                }}
              >
                <label className="field">
                  {invitation.existing
                    ? 'Kata sandi akun panitia'
                    : 'Buat kata sandi'}
                  <input
                    type="password"
                    autoComplete={
                      invitation.existing ? 'current-password' : 'new-password'
                    }
                    required
                    minLength={invitation.existing ? 1 : 10}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={accept.isPending}
                  />
                </label>
                {!invitation.existing && (
                  <label className="field">
                    Ulangi kata sandi
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={10}
                      maxLength={128}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      disabled={accept.isPending}
                    />
                  </label>
                )}
                {accept.error && <p role="alert">{accept.error.message}</p>}
                <button className="primary wide" disabled={accept.isPending}>
                  {accept.isPending ? 'Memproses…' : 'Terima undangan'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1>Undangan Panitia</h1>
              {preview.isFetching ? (
                <p role="status">Mengecek undangan…</p>
              ) : (
                <>
                  <p role="alert">
                    {preview.error?.message ??
                      'Link undangan belum lengkap. Buka lagi dari pesan WhatsApp, ya.'}
                  </p>
                  <Link to="/staff" className="secondary">
                    Buka Ruang Panitia
                  </Link>
                </>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
