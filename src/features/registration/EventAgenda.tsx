import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import CenteredDialog from '../CenteredDialog';
import agenda from './depok-agenda.json';
import './event-agenda.css';

const wibDate = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeZone: 'Asia/Jakarta',
});

export default function EventAgenda({
  startsAt,
  endsAt,
}: {
  startsAt: string | null;
  endsAt: string | null;
}) {
  const [open, setOpen] = useState(false);
  const matchesEvent =
    startsAt &&
    endsAt &&
    wibDate.format(new Date(startsAt)) === '31 Desember 2026' &&
    wibDate.format(new Date(endsAt)) === '1 Januari 2027';

  const morning = agenda.findIndex(({ time }) => time.startsWith('03.45'));
  const days = [
    { label: 'Kamis, 31 Desember 2026', items: agenda.slice(0, morning) },
    { label: 'Jumat, 1 Januari 2027', items: agenda.slice(morning) },
  ];
  return (
    <>
      <button
        type="button"
        className="secondary agenda-trigger"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <CalendarDays size={17} aria-hidden="true" /> Lihat susunan acara
      </button>
      {open && (
        <CenteredDialog
          title="Susunan acara mabit"
          onClose={() => setOpen(false)}
        >
          <p className="agenda-note">
            {!matchesEvent &&
              'Ini susunan acara dari proposal Mabit MTA Cabang Depok untuk 31 Desember 2026 – 1 Januari 2027. Untuk tanggal pelaksanaan acara ini, lihat jadwal pada halaman pendaftaran. '}
            Semua jam dalam WIB. Waktu salat mengikuti jadwal setempat. Panitia
            bisa menyesuaikan agenda saat acara berlangsung.
          </p>
          {days.map(({ label, items }) => (
            <section className="agenda-day" key={label}>
              <h3>{label}</h3>
              <ol>
                {items.map(({ time, activity, lead }) => (
                  <li key={time}>
                    <strong>
                      {time}
                      {time.startsWith('23.05') ? ' (hingga Jumat)' : ''}
                    </strong>
                    <span>
                      {activity}
                      <small>{lead}</small>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <div className="agenda-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setOpen(false)}
            >
              Tutup
            </button>
          </div>
        </CenteredDialog>
      )}
    </>
  );
}
