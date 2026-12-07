import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Compass,
  Download,
  HeartHandshake,
  MapPin,
  MoonStar,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import RegistrationForm from './RegistrationForm';
import {
  loadEvent,
  myParticipant,
  recover,
  register,
  reissue,
  type RegistrationResult,
} from './api';
import { supabase } from '../../lib/supabase';
import { eventIdentity } from '../../lib/eventIdentity';
import ProfilePhoto from '../memory/ProfilePhoto';
import MissionPhotos from '../memory/MissionPhotos';
import RequiredQuizNotice from '../quiz/RequiredQuizNotice';
import PushSettings from '../PushSettings';
import type { RegistrationData } from '../../../shared/registration';
import { formatParticipantCode } from '../../../shared/ticket';
import { useEventClosed } from '../EventBoundary';
import { clearParticipantDrafts } from '../game/drafts';
import CurrentActivity from '../CurrentActivity';

const defaultSlug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat';
export default function ParticipantEntry() {
  const { slug = defaultSlug } = useParams();
  return <RegistrationPage key={slug} />;
}
function RegistrationPage() {
  const closed = useEventClosed();
  const { slug = defaultSlug } = useParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [result, setResult] = useState<RegistrationResult | null>(null),
    [recovery, setRecovery] = useState(''),
    [showRecovery, setShowRecovery] = useState(false);
  const request = useRef<{ id: string; payload: string } | null>(null);
  const event = useQuery({
    queryKey: ['event', slug],
    queryFn: () => loadEvent(slug),
  });
  const participant = useQuery({
    queryKey: ['my-participant', event.data?.id],
    queryFn: () => myParticipant(event.data!.id),
    enabled: !!event.data,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const done = (value: RegistrationResult) => {
    cache.removeQueries({ queryKey: ['my-participant'] });
    setResult(value);
    setRecovery('');
    setShowRecovery(false);
    navigate(`/e/${slug}/ticket`);
  };
  const registration = useMutation({
    mutationFn: (form: RegistrationData) => {
      const payload = JSON.stringify({ eventId: event.data!.id, form });
      if (!request.current || request.current.payload !== payload)
        request.current = { id: crypto.randomUUID(), payload };
      return register(event.data!.id, request.current.id, form);
    },
    onSuccess: done,
  });
  const restoration = useMutation({
    mutationFn: () => recover(recovery, event.data!.id),
    onSuccess: (value) => {
      clearParticipantDrafts();
      done(value);
    },
  });
  const rotation = useMutation({
    mutationFn: () => reissue(participant.data?.id ?? result!.participantId),
    onSuccess: done,
  });
  const date = event.data?.starts_at
    ? new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(event.data.starts_at))
    : 'Jadwalnya menyusul dari panitia';
  const configured = !!supabase;
  const download = () => {
    if (!result?.recoveryCode || !result.ticketToken) return;
    const blob = new Blob(
      [
        `JEJAK SAHABAT — SIMPAN SENDIRI, YA\nAcara: ${event.data?.title}\nTiket: ${result.ticketToken}\nKode peserta: ${formatParticipantCode(result.recoveryCode)}\nPakai kode peserta untuk check-in atau buka tiket di HP lain.\nBuka tiketmu: ${location.origin}/e/${slug}/ticket\nCukup tunjukkan kode ini ke panitia saat check-in. Kalau bikin tiket baru, kode lama tidak bisa dipakai lagi.`,
      ],
      { type: 'text/plain;charset=utf-8' },
    );
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'jejak-sahabat-tiket-pribadi.txt';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <header className="site-header">
        <Link className="brand" to={`/e/${slug}`}>
          <span className="brand-icon">
            <MoonStar size={23} />
          </span>
          <span>
            jejak<span className="brand-light">sahabat</span>
            <small>PEMUDA MTA · DEPOK, DIY</small>
          </span>
        </Link>
        <nav>
          <a href="#perjalanan">Tentang acara</a>
          <a className="mobile-registration-link" href="#registrasi">
            {result || participant.data ? 'Tiketmu' : 'Daftar'}
          </a>
          <span className="nav-divider" />
          <span className="nav-caption">Kenalan. Main. Jadi teman.</span>
        </nav>
      </header>
      <main className="layout">
        <aside className="story" id="perjalanan">
          <div className="eyebrow">
            <span /> {eventIdentity.toUpperCase()}
          </div>
          <h1>
            Datang sebagai
            <br />
            peserta.
            <br />
            Pulang sebagai
            <br />
            <em>sahabat.</em>
          </h1>
          <p className="story-description">
            Yuk, kenalan, main bareng, dan saling berbagi. Satu malam buat
            tambah teman dan bawa pulang cerita seru.
          </p>
          <div className="event-meta">
            <span>
              <CalendarDays size={17} />
              {date}
            </span>
            <span>
              <MapPin size={17} />
              {event.data?.location || 'Lokasinya menyusul dari panitia'}
            </span>
          </div>
          <div className="journey-card">
            <div className="journey-top">
              <span>
                <Compass size={17} /> YANG BAKAL KITA LAKUKAN
              </span>
              <Sparkles size={16} />
            </div>
            <div className="journey-path">
              <span>
                <Users size={19} />
                <small>Ukhuwah</small>
              </span>
              <i />
              <span>
                <Compass size={19} />
                <small>Ilmu</small>
              </span>
              <i />
              <span>
                <ShieldCheck size={19} />
                <small>Amanah</small>
              </span>
              <i />
              <span>
                <HeartHandshake size={19} />
                <small>Kepedulian</small>
              </span>
            </div>
            <div className="journey-bottom">
              <span className="sun-symbol">✺</span>
              <span>
                Bareng-bareng sampai pagi.
                <br />
                <strong>Sampai ketemu di Fajar Ukhuwah!</strong>
              </span>
            </div>
          </div>
          <blockquote>
            “Langkah kecil jadi lebih ringan
            <br />
            kalau bareng-bareng.”<cite>LEBIH SERU KALAU BARENG</cite>
          </blockquote>
          <div className="story-bottom">
            <span className="tiny-star">✧</span> Di sini, kamu bisa jadi diri
            sendiri.
          </div>
        </aside>
        <section
          id="registrasi"
          className="registration-panel"
          aria-label="Pendaftaran peserta"
        >
          <div className="panel-top">
            <span>
              <Ticket size={15} /> PENDAFTARAN PESERTA
            </span>
            <span className="panel-tag">JEJAK SAHABAT</span>
          </div>
          {event.data && (
            <p className="notice event-context">{event.data.title}</p>
          )}
          {!configured ? (
            <>
              <div className="preview-notice" role="status">
                Form ini masih contoh. Kamu bisa coba mengisinya, tapi datanya
                belum bisa disimpan.
              </div>
              <RegistrationForm
                event={null}
                onSubmit={() => {}}
                pending={false}
                error=""
              />
            </>
          ) : event.isPending ? (
            <div className="form-content" role="status">
              <h2>Menyiapkan acara…</h2>
            </div>
          ) : event.isError ? (
            <div className="form-content">
              <h2>Belum terhubung.</h2>
              <p role="alert">{event.error.message}</p>
              <button className="primary" onClick={() => void event.refetch()}>
                Coba lagi
              </button>
            </div>
          ) : !event.data ? (
            <div className="form-content">
              <h2>Acara belum tersedia.</h2>
              <p className="muted">
                Cek link undanganmu atau tanya panitia, ya.
              </p>
            </div>
          ) : result || participant.data ? (
            <div className="form-content ticket">
              <div className="success-icon">
                <Check size={25} />
              </div>
              <div className="section-label">KAMU SUDAH TERDAFTAR!</div>
              <h2>{event.data.title}</h2>
              {participant.data?.status === 'checked_in' && !closed && (
                <PushSettings eventId={event.data.id} />
              )}
              {participant.data?.status === 'checked_in' && !closed && (
                <ProfilePhoto
                  eventId={event.data.id}
                  userId={participant.data.authUserId || participant.data.id}
                />
              )}
              <h2>
                {closed ? 'Terima kasih sudah hadir, ' : 'Sampai bertemu, '}
                {participant.data?.nickname || 'sahabat'}!
              </h2>
              <p className="muted">
                {closed
                  ? 'Acara sudah selesai. Simpan kenanganmu dan sampai ketemu lagi, ya!'
                  : participant.data?.status === 'checked_in'
                    ? 'Kamu sudah check-in. Selamat ikut acara, ya!'
                    : 'Pas datang, tunjukkan tiket ini ke panitia untuk check-in. Setelah itu, kamu bisa lihat kelompokmu di sini.'}
              </p>
              {participant.data?.status === 'checked_in' && !closed ? (
                <>
                  <CurrentActivity
                    eventId={event.data.id}
                    userId={participant.data.authUserId || participant.data.id}
                  />
                  <Link className="primary wide" to={`/e/${slug}/quiz`}>
                    Main kuis pribadi <ArrowRight size={17} />
                  </Link>
                  <Link className="secondary wide" to={`/e/${slug}/friends`}>
                    Ikut Tantangan Kenalan
                  </Link>
                  <Link
                    className="secondary wide"
                    to={`/e/${slug}/required-quiz`}
                  >
                    Kuis wajib setelah sesi
                  </Link>
                  {participant.data && (
                    <RequiredQuizNotice
                      eventId={event.data.id}
                      userId={
                        participant.data.authUserId || participant.data.id
                      }
                    />
                  )}
                  <Link className="text-button" to={`/e/${slug}/memories`}>
                    Buku Kenangan & foto pribadiku
                  </Link>
                  {participant.data && (
                    <details className="game-panel">
                      <summary>Foto profil & foto kelompok</summary>
                      <MissionPhotos
                        eventId={event.data.id}
                        userId={
                          participant.data.authUserId || participant.data.id
                        }
                      />
                    </details>
                  )}
                </>
              ) : (
                <p className="muted">
                  {closed
                    ? 'Aktivitas sudah ditutup. Kamu masih bisa membuka kenangan yang sudah tersedia.'
                    : 'Kuis, foto, dan tantangan akan terbuka setelah kamu check-in ke panitia.'}
                </p>
              )}
              {participant.data?.status === 'checked_in' && !closed && (
                <div className="participant-team">
                  <span>KELOMPOK SAHABATMU</span>
                  <strong>
                    {participant.data.team
                      ? `${participant.data.team.companionName}${participant.data.team.label ? ` · ${participant.data.team.label}` : ''}`
                      : 'Belum dapat kelompok? Tanya panitia, ya.'}
                  </strong>
                  <Link className="primary wide" to={`/e/${slug}/game`}>
                    Buka misi kelompok <ArrowRight size={17} />
                  </Link>
                  <Link className="text-button" to={`/e/${slug}/capsule`}>
                    Kapsul Fajar & kenangan
                  </Link>
                </div>
              )}
              {result?.ticketToken ? (
                <>
                  <div className="qr-wrap">
                    <QRCodeSVG
                      value={`JS-TICKET:${result.ticketToken}`}
                      size={180}
                      level="M"
                    />
                  </div>
                  <p className="ticket-status">
                    {participant.data?.status === 'checked_in'
                      ? 'SUDAH CHECK-IN · SELAMAT DATANG'
                      : 'TERDAFTAR · MENUNGGU CHECK-IN'}
                  </p>
                  <div className="recovery-box">
                    <strong>Kode peserta</strong>
                    <code className="participant-code">
                      {formatParticipantCode(result.recoveryCode!)}
                    </code>
                    <small>
                      Pakai kode ini untuk check-in atau buka tiket di HP lain.
                      Simpan sendiri, ya. Tidak perlu kode dari SMS.
                    </small>
                  </div>
                  <button className="primary wide" onClick={download}>
                    <Download size={17} /> Simpan tiket & kode peserta
                  </button>
                  {result.recoveryCode?.length !== 8 && (
                    <>
                      <button
                        className="text-button"
                        disabled={rotation.isPending}
                        onClick={() => rotation.mutate()}
                      >
                        {rotation.isPending
                          ? 'Mengganti kode…'
                          : 'Ganti ke kode yang lebih pendek'}
                      </button>
                      <p className="muted">
                        Kode lama masih bisa buat check-in. Kalau kamu ganti,
                        tiket dan kode lama tidak bisa dipakai lagi.
                      </p>
                      {rotation.error && (
                        <p className="alert" role="alert">
                          {rotation.error.message}
                        </p>
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="notice">
                    Kamu sudah terdaftar. Buat tiket baru supaya bisa dilihat di
                    sini. Kamu akan dapat kode peserta yang lebih pendek. Tiket
                    dan kode lama tidak bisa dipakai lagi.
                  </div>
                  <button
                    disabled={rotation.isPending}
                    className="secondary wide"
                    onClick={() => rotation.mutate()}
                  >
                    {rotation.isPending ? 'Membuat tiket…' : 'Buat tiket baru'}
                  </button>
                  {rotation.error && (
                    <p role="alert" className="alert">
                      {rotation.error.message}
                    </p>
                  )}
                </>
              )}
              <p className="form-footnote">
                {date} · {event.data.location}
              </p>
            </div>
          ) : showRecovery || closed ? (
            <div className="form-content">
              <div className="section-label">BUKA TIKETMU</div>
              <h2>{event.data.title}</h2>
              <h2>Hai, ketemu lagi!</h2>
              <p className="muted">
                Masukkan kode di tiketmu, misalnya ABCD-EFGH. Kode panjang yang
                lama juga bisa. Setelah masuk, kamu akan dapat kode baru dan
                tiket di HP atau browser sebelumnya tidak bisa dibuka lagi.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  restoration.mutate();
                }}
              >
                <label className="field">
                  <span>Kode peserta (kode lama juga bisa)</span>
                  <input
                    required
                    value={recovery}
                    onChange={(e) => setRecovery(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="ABCD-EFGH"
                    maxLength={80}
                  />
                </label>
                {restoration.error && (
                  <p role="alert" className="alert">
                    {restoration.error.message}
                  </p>
                )}
                <button
                  className="primary wide"
                  disabled={restoration.isPending}
                >
                  {restoration.isPending ? 'Membuka tiket…' : 'Buka tiket saya'}
                  <ArrowRight size={17} />
                </button>
              </form>
              <button
                className="text-button"
                onClick={() => setShowRecovery(false)}
              >
                <ArrowLeft size={16} /> Kembali ke pendaftaran
              </button>
            </div>
          ) : participant.isPending ? (
            <div className="form-content" role="status">
              Mengecek pendaftaran…
            </div>
          ) : participant.isError ? (
            <div className="form-content">
              <p role="alert">{participant.error.message}</p>
              <button
                className="primary"
                onClick={() => void participant.refetch()}
              >
                Coba lagi
              </button>
            </div>
          ) : !event.data.registration_open ? (
            <div className="form-content">
              <h2>Pendaftaran sedang ditutup.</h2>
              <p className="muted">Tanya panitia untuk info acaranya, ya.</p>
              <button
                className="text-button"
                onClick={() => setShowRecovery(true)}
              >
                Sudah daftar? Buka tiketmu
              </button>
            </div>
          ) : (
            <>
              <RegistrationForm
                event={event.data}
                pending={registration.isPending}
                error={registration.error?.message || ''}
                onSubmit={(data) => registration.mutate(data)}
              />
              <div className="existing-ticket">
                Sudah pernah daftar?{' '}
                <button onClick={() => setShowRecovery(true)}>
                  Buka tiket saya <ArrowRight size={13} />
                </button>
              </div>
            </>
          )}
        </section>
      </main>
      <footer className="site-footer">
        <span>
          JEJAK SAHABAT <span className="footer-dot">/</span> Semalam bareng,
          pulang jadi teman.
        </span>
        <span>
          Biar makin akrab <HeartHandshake size={15} />
          <Link to={`/e/${slug}/staff`}>Ruang panitia</Link>
        </span>
      </footer>
    </>
  );
}
