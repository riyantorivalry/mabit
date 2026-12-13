import { useState } from 'react';
import { supabase } from '../lib/supabase';
export default function PushSettings({
  eventId,
  variant = 'default',
}: {
  eventId: string;
  variant?: 'default' | 'ticket';
}) {
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const supported =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  const key = import.meta.env.VITE_PUSH_PUBLIC_KEY as string | undefined;
  const change = async (enable: boolean) => {
    setBusy(true);
    setMessage('');
    try {
      const registration =
        await navigator.serviceWorker.register('/push-sw.js');
      await navigator.serviceWorker.ready;
      if (enable && (await Notification.requestPermission()) !== 'granted')
        throw Error(
          'Izin notifikasi belum diberikan. Kamu bisa mengubahnya di pengaturan browser.',
        );
      let subscription = await registration.pushManager.getSubscription();
      if (enable && !subscription) {
        const bytes = Uint8Array.from(
          atob(key!.replace(/-/g, '+').replace(/_/g, '/')),
          (c) => c.charCodeAt(0),
        );
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: bytes,
        });
      }
      if (subscription) {
        const { error } = await supabase!.rpc('set_push_subscription', {
          p_event: eventId,
          p_subscription: subscription.toJSON(),
          p_enabled: enable,
        });
        if (error)
          throw Error('Belum bisa menyimpan pengaturan notifikasi. Coba lagi.');
      }
      setMessage(
        enable
          ? 'Notifikasi HP aktif untuk acara ini.'
          : 'Notifikasi HP dimatikan untuk acara ini. Acara lain tetap aktif.',
      );
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : 'Notifikasi belum bisa diaktifkan.',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <details
      className={
        variant === 'ticket'
          ? 'ticket-details ticket-notifications'
          : 'game-panel'
      }
    >
      <summary>Notifikasi di HP</summary>
      <p className="muted">
        Misi dimulai, kuis wajib dibuka, dan kabar masuk 10 besar. Ranking tidak
        dikirim saat disembunyikan. Untuk iPhone, tambahkan aplikasi ke Home
        Screen dulu. Pakai HTTPS saat membuka dari HP.
      </p>
      {supported && key ? (
        <div className="notification-actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void change(true)}
          >
            Aktifkan notifikasi
          </button>{' '}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void change(false)}
          >
            Matikan notifikasi
          </button>
        </div>
      ) : (
        <p className="muted">
          {!key
            ? 'Notifikasi belum dikonfigurasi pengelola.'
            : 'Browser ini belum mendukung notifikasi, atau halaman belum memakai HTTPS.'}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
