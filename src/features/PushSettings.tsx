import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

async function readPushStatus(eventId: string) {
  if (Notification.permission !== 'granted') return false;

  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return false;

  const { data, error } = await supabase!.rpc('get_push_subscription_status', {
    p_event: eventId,
    p_endpoint: subscription.endpoint,
  });
  if (error) throw error;
  return data === true;
}

export default function PushSettings({
  eventId,
  variant = 'default',
}: {
  eventId: string;
  variant?: 'default' | 'ticket';
}) {
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    eventId: string;
    active: boolean | 'error';
  }>();
  const active = status?.eventId === eventId ? status.active : undefined;
  const supported =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  const key = import.meta.env.VITE_PUSH_PUBLIC_KEY as string | undefined;

  useEffect(() => {
    if (!supported || !key || busy) return;

    let current = true;
    let readVersion = 0;
    const refresh = async () => {
      const version = ++readVersion;
      const result = await readPushStatus(eventId).catch(
        () => 'error' as const,
      );
      if (current && version === readVersion) {
        setStatus({ eventId, active: result });
      }
    };

    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      current = false;
      window.removeEventListener('focus', refresh);
    };
  }, [busy, eventId, key, supported]);

  const change = async (enable: boolean) => {
    setBusy(true);
    setMessage('');
    try {
      if (
        enable &&
        Notification.permission !== 'granted' &&
        (await Notification.requestPermission()) !== 'granted'
      )
        throw Error(
          'Izin notifikasi belum diberikan. Kamu bisa mengubahnya di pengaturan browser.',
        );
      const registration = enable
        ? await navigator.serviceWorker.register('/push-sw.js')
        : await navigator.serviceWorker.getRegistration('/');
      if (enable) await navigator.serviceWorker.ready;
      let subscription = await registration?.pushManager.getSubscription();
      if (enable && registration && !subscription) {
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
      setStatus({ eventId, active: enable });
      setMessage(
        enable
          ? 'Notifikasi HP aktif untuk acara ini.'
          : 'Notifikasi HP dimatikan untuk acara ini.',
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
        Dapatkan pengingat misi dan kuis wajib di HP ini. Kabar masuk 10 besar
        dikirim saat peringkat ditampilkan.
      </p>
      {typeof navigator !== 'undefined' &&
        /iPhone|iPad|iPod/.test(navigator.userAgent) && (
          <p className="muted">
            Di iPhone atau iPad, tambahkan aplikasi ke Layar Utama untuk
            menyalakan notifikasi.
          </p>
        )}
      {supported && key ? (
        <div className="notification-actions">
          {typeof active === 'boolean' ? (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void change(!active)}
            >
              {active ? 'Matikan notifikasi' : 'Aktifkan notifikasi'}
            </button>
          ) : (
            <p className="muted" role="status">
              {active === 'error'
                ? 'Status notifikasi belum bisa dicek. Coba muat ulang halaman.'
                : 'Lagi cek status notifikasi…'}
            </p>
          )}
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
