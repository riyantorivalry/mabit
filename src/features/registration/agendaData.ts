import { z } from 'zod';
import proposal from './depok-agenda.json';

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const activity = z
  .object({
    day: z.number().int().min(1).max(31),
    start: clock,
    end: clock,
    activity: z.string().trim().min(1).max(300),
    lead: z.string().trim().max(120).optional(),
  })
  .refine((item) => item.start !== item.end);
export const agendaItems = z.array(activity).max(100);
export type AgendaItem = z.infer<typeof activity>;

const dayKey = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const label = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
export function agendaDayLabel(startsAt: string | null, day: number) {
  if (!startsAt) return `Hari ${day}`;
  const start = Date.parse(dayKey.format(new Date(startsAt)) + 'T00:00:00Z');
  return label.format(new Date(start + (day - 1) * 86400000));
}
export const proposalAgenda = proposal.map(
  ({ time, activity, lead }, index) => {
    const [start, end] = time.split('–').map((part) => part.replace('.', ':'));
    return {
      day: index < proposal.findIndex((item) => 'newDay' in item) ? 1 : 2,
      start,
      end,
      activity,
      lead,
    };
  },
);
export function usesDepokProposal(event: {
  slug: string;
  starts_at: string | null;
  ends_at: string | null;
}) {
  return (
    ['mabit-pemuda-depok', 'mabit-pemuda-mta'].includes(event.slug) &&
    !!event.starts_at &&
    !!event.ends_at &&
    dayKey.format(new Date(event.starts_at)) === '2026-12-31' &&
    dayKey.format(new Date(event.ends_at)) === '2027-01-01'
  );
}

export function readAgendaCsv(text: string): AgendaItem[] {
  const input = text.replace(/^\uFEFF/, '').trim();
  const separator = input.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index <= input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === undefined)
        throw Error('Ada tanda kutip CSV yang belum ditutup.');
      if (character === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else value += character;
    } else if (character === '"' && !value) {
      quoted = true;
    } else if (
      character === separator ||
      character === '\n' ||
      character === undefined
    ) {
      row.push(value.trim());
      value = '';
      if (character !== separator) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (character !== '\r') value += character;
  }
  if (
    rows
      .shift()
      ?.map((name) => name.toLowerCase())
      .join(',') !== 'hari,mulai,selesai,kegiatan,penanggung_jawab'
  ) {
    throw Error('Kolom CSV harus sama dengan file contoh.');
  }
  if (!rows.length || rows.length > 100)
    throw Error('Isi 1 sampai 100 kegiatan.');
  return rows.map(([day, start, end, name, lead], index) => {
    const result = activity.safeParse({
      day: Number(day),
      start,
      end,
      activity: name,
      lead,
    });
    if (rows[index].length !== 5 || !result.success)
      throw Error(
        `Kegiatan ke-${index + 1} belum valid. Cek hari, jam WIB (HH:MM), dan nama kegiatan.`,
      );
    return result.data;
  });
}
