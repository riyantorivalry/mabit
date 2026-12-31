import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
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
  Trophy,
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
import PushSettings from '../PushSettings';
import type { RegistrationData } from '../../../shared/registration';
import { formatParticipantCode } from '../../../shared/ticket';
import { useEventClosed } from '../EventBoundary';
import { clearParticipantDrafts } from '../game/drafts';
import CurrentActivity from '../CurrentActivity';
import EventAgenda from './EventAgenda';
import EventBrochure from './EventBrochure';
import ParticipantNav from '../ParticipantNav';
import Feedback from '../Feedback';

const defaultSlug = import.meta.env.VITE_EVENT_SLUG || 'jejak-sahabat';
const eventDateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});

function formatEventDates(startsAt?: string | null, endsAt?: string | null) {
  if (!startsAt) return 'Jadwalnya menyusul dari panitia';
  const start = new Date(startsAt);
  const first = eventDateFormat.format(start);
  if (!endsAt) return first;

  const last = eventDateFormat.format(new Date(endsAt));
  if (first === last) return first;

  const [firstDay, ...firstMonthYear] = first.split(' ');
  const lastMonthYear = last.split(' ').slice(1);
  return firstMonthYear.join(' ') === lastMonthYear.join(' ')
    ? `${firstDay} - ${last}`
    : `${first} - ${last}`;
}
export default function ParticipantEntry() {
  const { slug = defaultSlug } = useParams();
  return <RegistrationPage key={slug} />;
}
function RegistrationPage() {
  const closed = useEventClosed();
  const { slug = defaultSlug } = useParams();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const requestedKeepsake = new URLSearchParams(search).get('returnTo');
  const keepsake =
    requestedKeepsake === 'memories' || requestedKeepsake === 'capsule'
      ? requestedKeepsake
      : null;
  const ticketPage = /\/ticket\/?$/.test(pathname);
  const cache = useQueryClient();
  const [result, setResult] = useState<RegistrationResult | null>(null),
    [recovery, setRecovery] = useState(''),
    [showRecovery, setShowRecovery] = useState(false),
    [showForm, setShowForm] = useState(false);
  const registrationPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (showForm && !ticketPage) registrationPanel.current?.focus();
  }, [showForm, ticketPage]);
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
    navigate(`/e/${slug}/ticket${keepsake ? `?returnTo=${keepsake}` : ''}`);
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
  const date = formatEventDates(event.data?.starts_at, event.data?.ends_at);
  const configured = !!supabase;
  const hasTicket = !!(result || participant.data);
  const checkedIn = !closed && participant.data?.status === 'checked_in';
  const showInvitation = !closed && !hasTicket && !ticketPage;
  const canRegister =
    !closed &&
    !hasTicket &&
    !ticketPage &&
    (!configured || (!!event.data?.registration_open && participant.isSuccess));
  const showPanel = !canRegister || showForm || showRecovery;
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
          {showInvitation && <a href="#perjalanan">Tentang acara</a>}
          {!closed && (
            <Link className="mobile-registration-link" to={`/e/${slug}/ticket`}>
              Buka tiket
            </Link>
          )}
        </nav>
      </header>
      <main
        className={
          !showInvitation
            ? 'layout closed-recovery'
            : showPanel
              ? 'layout'
              : 'layout invitation-layout'
        }
      >
        {showInvitation && (
          <aside className="story" id="perjalanan">
            <div className="eyebrow">
              <span /> {eventIdentity.toUpperCase()}
            </div>
            <h1 className="invitation-title">
              Satu malam, sejuta cerita,
              <em>semangat baru!</em>
            </h1>
            <div className="invitation-copy">
              <p className="story-description">
                Semalam buat belajar, kenalan, dan menyelesaikan misi bareng.
              </p>
              <div className="invitation-first-time">
                <Users size={20} aria-hidden="true" />
                <div>
                  <strong>Baru pertama kali ikut mabit?</strong>
                  <p>
                    Datang sendiri juga nggak masalah. Panitia siap bantu kamu
                    gabung dalam misi kelompok.
                  </p>
                </div>
              </div>
            </div>
            <div className="event-meta">
              {event.data && <strong>{event.data.title}</strong>}
              <span>
                <CalendarDays size={17} />
                {date}
                {event.data?.starts_at &&
                  ` · Mulai ${new Date(event.data.starts_at).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB`}
              </span>
              <span>
                <MapPin size={17} />
                {event.data?.location || 'Lokasinya menyusul dari panitia'}
              </span>
            </div>
            {canRegister && (
              <button
                type="button"
                className="primary story-register"
                aria-expanded={showForm}
                onClick={() => {
                  if (showForm) registrationPanel.current?.focus();
                  else {
                    setShowRecovery(false);
                    setShowForm(true);
                  }
                }}
              >
                Daftar mabit <ArrowRight size={17} />
              </button>
            )}
            {event.data && <EventAgenda event={event.data} />}
            {event.data && <EventBrochure slug={event.data.slug} />}
            <div className="journey-card">
              <div className="journey-top">
                <span>
                  <Compass size={17} /> KEGIATAN SELAMA MABIT
                </span>
                <Sparkles size={16} />
              </div>
              <div className="journey-path">
                <span>
                  <Users size={19} />
                  <small>Kenalan</small>
                </span>
                <i />
                <span>
                  <Compass size={19} />
                  <small>Kajian</small>
                </span>
                <i />
                <span>
                  <ShieldCheck size={19} />
                  <small>Misi kelompok</small>
                </span>
                <i />
                <span>
                  <Trophy size={19} />
                  <small>Kuis</small>
                </span>
                <i />
                <span>
                  <HeartHandshake size={19} />
                  <small>Aksi peduli</small>
                </span>
              </div>
              <div className="journey-bottom">
                <span className="sun-symbol">✺</span>
                <span>
                  Kamu akan bawa pulang foto dan cerita dari{' '}
                  <strong>Buku Kenangan</strong>.
                </span>
              </div>
            </div>
          </aside>
        )}
        {showPanel && (
          <section
            id="registrasi"
            ref={registrationPanel}
            tabIndex={-1}
            className="registration-panel"
            aria-label="Pendaftaran peserta"
          >
            <div className="panel-top">
              <span>
                <Ticket size={15} />{' '}
                {closed
                  ? 'AKSES KENANGAN'
                  : hasTicket || ticketPage
                    ? 'TIKET PESERTA'
                    : 'PENDAFTARAN PESERTA'}
              </span>
              <span className="panel-tag">JEJAK SAHABAT</span>
            </div>
            {event.data && !hasTicket && !closed && (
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
                <button
                  className="primary"
                  onClick={() => void event.refetch()}
                >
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
            ) : participant.data?.status === 'inactive' ? (
              <div className="form-content" role="status">
                <h2>Status pesertamu tidak aktif</h2>
                <p>Hubungi panitia kalau kamu perlu bantuan.</p>
              </div>
            ) : result || participant.data ? (
              <div className="form-content ticket">
                <header className="ticket-welcome">
                  <div className="ticket-welcome-icon">
                    <Check size={24} aria-hidden="true" />
                  </div>
                  <div>
                    <div className="section-label">
                      {checkedIn
                        ? 'SUDAH CHECK-IN'
                        : closed
                          ? 'AKSES KENANGAN'
                          : 'MENUNGGU CHECK-IN'}
                    </div>
                    <h2>
                      {checkedIn
                        ? 'Selamat datang, '
                        : closed
                          ? 'Terima kasih sudah hadir, '
                          : `Sampai bertemu di ${event.data.title}, `}
                      {participant.data?.nickname || 'sahabat'}!
                    </h2>
                    {(checkedIn || closed) && <p>{event.data.title}</p>}
                  </div>
                  {checkedIn && participant.data && (
                    <ProfilePhoto
                      eventId={event.data.id}
                      userId={
                        participant.data.authUserId || participant.data.id
                      }
                    />
                  )}
                </header>
                {!closed && <EventAgenda event={event.data} />}
                <EventBrochure slug={event.data.slug} />
                {participant.data &&
                  participant.data.status !== 'inactive' &&
                  (checkedIn ||
                    participant.data.status === 'checked_in' ||
                    participant.data.checked_in_at) && (
                    <Feedback
                      eventId={event.data.id}
                      userId={
                        participant.data.authUserId || participant.data.id
                      }
                    />
                  )}
                {checkedIn && participant.data ? (
                  <div className="ticket-dashboard">
                    <div className="ticket-team-summary">
                      <Users size={21} aria-hidden="true" />
                      <div>
                        <strong>
                          {participant.data.team
                            ? [
                                participant.data.team.companionName,
                                participant.data.team.label,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : 'Kelompok belum ditentukan'}
                        </strong>
                        <p>
                          {participant.data.team
                            ? 'Kelompokmu selama mabit'
                            : 'Panitia akan membagikan kelompok. Sambil menunggu, kamu bisa ikut kegiatan yang tersedia.'}
                        </p>
                      </div>
                    </div>
                    <CurrentActivity
                      eventId={event.data.id}
                      userId={
                        participant.data.authUserId || participant.data.id
                      }
                      hasTeam={!!participant.data.team}
                    />
                    <details className="ticket-details">
                      <summary>
                        {participant.data.team
                          ? 'Foto profil dan kelompok'
                          : 'Foto pribadi'}
                      </summary>
                      <MissionPhotos
                        key={
                          participant.data.team
                            ? 'team-photos'
                            : 'personal-photos'
                        }
                        eventId={event.data.id}
                        userId={
                          participant.data.authUserId || participant.data.id
                        }
                        allowGroup={!!participant.data.team}
                      />
                    </details>
                    <details className="ticket-details">
                      <summary>Kenangan mabit</summary>
                      <p>Panitia membuka akses kenangan di sesi penutup.</p>
                      <div className="ticket-keepsake-links">
                        <Link to={'/e/' + slug + '/memories'}>
                          Buku Kenangan
                        </Link>
                        <Link to={'/e/' + slug + '/capsule'}>
                          Pesan &amp; Kartu Kenangan
                        </Link>
                      </div>
                    </details>
                    <PushSettings eventId={event.data.id} variant="ticket" />
                  </div>
                ) : (
                  !closed && (
                    <p className="ticket-arrival">
                      Tunjukkan QR atau kode peserta ke panitia saat tiba. Kuis,
                      foto, dan tantangan terbuka setelah kamu check-in.
                    </p>
                  )
                )}
                <details
                  className="ticket-details ticket-credentials"
                  open={!!result?.ticketToken || !checkedIn}
                >
                  <summary>Tiket dan kode peserta</summary>
                  {result?.ticketToken ? (
                    <>
                      <div className="qr-wrap">
                        <QRCodeSVG
                          value={`JS-TICKET:${result.ticketToken}`}
                          size={180}
                          level="M"
                        />
                      </div>

                      <div className="recovery-box">
                        <strong>Kode peserta · simpan sendiri</strong>
                        <code className="participant-code">
                          {formatParticipantCode(result.recoveryCode!)}
                        </code>
                        <small>
                          Pakai kode ini untuk check-in atau buka tiket di HP
                          lain. Simpan sendiri, ya.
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
                            Kode lama masih bisa buat check-in. Kalau kamu
                            ganti, tiket dan kode lama tidak bisa dipakai lagi.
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
                        Kamu sudah terdaftar. Buat tiket baru supaya bisa
                        dilihat di sini. Kamu akan dapat kode peserta yang lebih
                        pendek. Tiket dan kode lama tidak bisa dipakai lagi.
                      </div>
                      <button
                        disabled={rotation.isPending}
                        className="secondary wide"
                        onClick={() => rotation.mutate()}
                      >
                        {rotation.isPending
                          ? 'Membuat tiket…'
                          : 'Buat tiket baru'}
                      </button>
                      {rotation.error && (
                        <p role="alert" className="alert">
                          {rotation.error.message}
                        </p>
                      )}
                    </>
                  )}
                </details>
                {keepsake ? (
                  <Link className="primary wide" to={`/e/${slug}/${keepsake}`}>
                    {keepsake === 'memories'
                      ? 'Lanjut ke Buku Kenangan'
                      : 'Lanjut ke Pesan & Kartu Kenangan'}
                  </Link>
                ) : closed ? (
                  <ParticipantNav slug={slug} />
                ) : null}
                <p className="form-footnote">
                  {date} · {event.data.location}
                </p>
              </div>
            ) : showRecovery || closed || ticketPage ? (
              <div className="form-content">
                <p className="section-label">{event.data.title}</p>
                <h1>{closed ? 'Pulihkan akses' : 'Buka tiketmu'}</h1>
                {!showInvitation && <EventBrochure slug={event.data.slug} />}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    restoration.mutate();
                  }}
                >
                  <label className="field">
                    <span>Kode peserta</span>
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
                  <p className="muted">
                    Kode lama juga bisa dipakai. Setelah dipulihkan, kamu akan
                    mendapat kode baru. Akses di perangkat lama akan berakhir.
                  </p>
                  {restoration.error && (
                    <p role="alert" className="alert">
                      {restoration.error.message}
                    </p>
                  )}
                  <button
                    className="primary wide"
                    disabled={restoration.isPending}
                  >
                    {restoration.isPending
                      ? 'Membuka akses…'
                      : closed
                        ? 'Pulihkan akses'
                        : 'Buka tiket saya'}
                    <ArrowRight size={17} />
                  </button>
                </form>
                {!closed && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setShowRecovery(false);
                      if (ticketPage) navigate(`/e/${slug}`);
                    }}
                  >
                    <ArrowLeft size={16} /> Kembali ke pendaftaran
                  </button>
                )}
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
        )}
      </main>
      <footer className="site-footer">
        <span>JEJAK SAHABAT</span>
        <span>
          <Link to={`/e/${slug}/staff`}>Ruang panitia</Link>
        </span>
      </footer>
    </>
  );
}
