import { useRef } from 'react';
import { CheckCircle2, LockKeyhole } from 'lucide-react';
import type { Assignment, Mission, GameSnapshot } from './api';
export function missionUnlocked(
  mission: Mission,
  teamId: string,
  data: Pick<GameSnapshot, 'missions' | 'assignments' | 'sessions'>,
) {
  const current = data.assignments.find(
    (a) => a.teamId === teamId && a.missionId === mission.id,
  );
  const previous = data.missions.filter((m) => m.code < mission.code);
  if (data.sessions)
    return (
      !!current &&
      previous.every(
        (m) => !!data.sessions?.find((s) => s.missionId === m.id)?.endedAt,
      )
    );
  return (
    !!current &&
    (current.state === 'completed' ||
      (previous.length === mission.code - 1 &&
        previous.every((m) =>
          data.assignments.some(
            (a) =>
              a.teamId === teamId &&
              a.missionId === m.id &&
              (a.state === 'completed' || !!a.sessionEndedAt),
          ),
        )))
  );
}
export function missionStatus(a: Assignment | undefined) {
  if (a?.sessionEndedAt && a.state !== 'completed') return 'Sesi selesai';
  return !a
    ? 'Menunggu permainan'
    : a.state === 'locked'
      ? 'Menunggu dibuka panitia'
      : a.state === 'completed'
        ? 'Selesai'
        : a.state === 'submitted'
          ? 'Menunggu dicek'
          : a.state === 'revision_requested'
            ? 'Perlu diperbaiki'
            : a.state === 'expired'
              ? 'Waktu pengerjaan habis'
              : a.state === 'available'
                ? 'Siap dimulai'
                : 'Sedang dikerjakan';
}
export default function MissionTabs({
  id,
  missions,
  selected,
  onSelect,
  available,
  caption,
}: {
  id: string;
  missions: Mission[];
  selected: string | undefined;
  onSelect: (id: string) => void;
  available: (m: Mission) => boolean;
  caption: (m: Mission) => string;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  return (
    <div
      className="mission-tabs"
      role="tablist"
      aria-label="Urutan misi"
      onKeyDown={(e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const list = missions.filter(available);
        if (!list.length) return;
        e.preventDefault();
        const i = list.findIndex((m) => m.id === selected);
        const next =
          e.key === 'Home'
            ? list[0]
            : e.key === 'End'
              ? list.at(-1)!
              : list[
                  (i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) %
                    list.length
                ];
        onSelect(next.id);
        refs.current.get(next.id)?.focus();
      }}
    >
      {missions.map((m) => (
        <button
          key={m.id}
          ref={(el) => {
            if (el) refs.current.set(m.id, el);
            else refs.current.delete(m.id);
          }}
          role="tab"
          id={`${id}-tab-${m.id}`}
          aria-controls={`${id}-panel`}
          aria-selected={selected === m.id}
          tabIndex={selected === m.id ? 0 : -1}
          disabled={!available(m)}
          className={`mission-tab mission-card ${selected === m.id ? 'chosen' : ''}`}
          onClick={() => onSelect(m.id)}
        >
          <span className="mission-tab-number">{m.code}</span>
          <span className="mission-tab-copy">
            <strong>{m.title}</strong>
            <small>{caption(m)}</small>
          </span>
          {!available(m) ? (
            <LockKeyhole size={15} />
          ) : caption(m).startsWith('Selesai') ? (
            <CheckCircle2 size={16} />
          ) : null}
        </button>
      ))}
    </div>
  );
}
