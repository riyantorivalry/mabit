import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import CenteredDialog from '../CenteredDialog';
import type { MabitEvent } from './api';
import {
  agendaDayLabel,
  proposalAgenda,
  usesDepokProposal,
} from './agendaData';
import './event-agenda.css';

export default function EventAgenda({
  event,
  staff = false,
}: {
  event: Pick<MabitEvent, 'slug' | 'starts_at' | 'ends_at' | 'agenda'>;
  staff?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const items =
    event.agenda ?? (usesDepokProposal(event) ? proposalAgenda : []);
  if (!items.length)
    return (
      <p className="muted agenda-unavailable">
        Jadwal lengkap menyusul dari panitia.
      </p>
    );
  const days = [...new Set(items.map((item) => item.day))].sort(
    (a, b) => a - b,
  );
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
          {days.map((day) => (
            <section className="agenda-day" key={day}>
              <header className="agenda-day-heading">
                <h3>{agendaDayLabel(event.starts_at, day)}</h3>
                <span>WIB</span>
              </header>
              <ol role="list">
                {items
                  .filter((item) => item.day === day)
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .map(({ start, end, activity, lead }, index) => (
                    <li key={`${start}-${index}`}>
                      <strong className="agenda-time">
                        {start.replace(':', '.')}–{end.replace(':', '.')}
                      </strong>
                      <div className="agenda-activity">
                        <span>{activity}</span>
                        {staff && lead && (
                          <small className="agenda-lead">
                            Penanggung jawab <strong>{lead}</strong>
                          </small>
                        )}
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          ))}
        </CenteredDialog>
      )}
    </>
  );
}
