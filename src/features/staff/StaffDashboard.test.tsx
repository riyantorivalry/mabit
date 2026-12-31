// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import {
  render,
  screen,
  cleanup,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard, CheckInPanel } from './StaffDashboard';
import {
  checkIn,
  deactivateParticipant,
  loadDashboard,
  manageTeams,
  reactivateParticipant,
} from './api';
vi.mock('./QrScanner', () => ({
  default: () => <div>Camera placeholder</div>,
}));
vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  checkIn: vi.fn(),
  loadDashboard: vi.fn(),
  manageTeams: vi.fn(),
  deactivateParticipant: vi.fn(),
  reactivateParticipant: vi.fn(),
}));
const eventId = 'd1c96752-6abe-45bb-8702-8d754ee3e815',
  teamId = '11111111-1111-4111-8111-111111111111',
  pid = '22222222-2222-4222-8222-222222222222';
const participant = {
  id: pid,
  fullName: 'Ahmad Farhan',
  nickname: 'Farhan',
  phone: '+6281234567890',
  origin: 'Bekasi',
  status: 'registered' as const,
  checkedInAt: null,
  createdAt: '2026-11-14T00:00:00Z',
  isStudying: true,
  studyMajor: 'Informatika',
  institution: 'Universitas A',
  isWorking: true,
  occupation: 'Pengembang',
  teamId: null,
};
const data = {
  rosterVersion: 4,
  participants: [participant],
  teams: [
    {
      id: teamId,
      companionName: 'Salman Al-Farisi',
      label: '',
      capacity: 8,
      count: 0,
    },
  ],
};
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  vi.mocked(loadDashboard).mockResolvedValue(structuredClone(data));
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
const wrap = (ui: React.ReactNode) =>
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
it('shows the registered branch in the roster and labels missing branch data', async () => {
  vi.mocked(loadDashboard).mockResolvedValue({
    ...data,
    participants: [
      { ...participant, branchName: 'Cabang Depok' },
      {
        ...participant,
        id: '33333333-3333-4333-8333-333333333333',
        fullName: 'Peserta Lama',
        nickname: 'Lama',
        branchName: null,
      },
    ],
  });
  wrap(<Dashboard eventId={eventId} userId="admin" title="Mabit" />);
  const roster = await screen.findByRole('table');
  expect(
    within(roster).getByRole('columnheader', { name: 'Asal cabang' }),
  ).toBeTruthy();
  expect(
    within(roster).getByRole('cell', { name: 'Cabang Depok' }),
  ).toBeTruthy();
  expect(
    within(roster).getByRole('cell', { name: 'Belum diisi' }),
  ).toBeTruthy();
});
it('confirms both status actions from the selected roster row', async () => {
  const user = userEvent.setup();
  vi.mocked(deactivateParticipant).mockImplementation(async () => {
    vi.mocked(loadDashboard).mockResolvedValue({
      ...data,
      participants: [{ ...participant, status: 'inactive' }],
    });
  });
  vi.mocked(reactivateParticipant).mockImplementation(async () => {
    vi.mocked(loadDashboard).mockResolvedValue(data);
  });
  wrap(<Dashboard eventId={eventId} userId="admin" title="Mabit" />);
  const select = await screen.findByRole('checkbox', {
    name: 'Pilih Ahmad Farhan',
  });
  expect(
    screen.queryByRole('button', { name: 'Nonaktifkan peserta' }),
  ).toBeNull();
  await user.click(select);
  await user.click(screen.getByRole('button', { name: 'Nonaktifkan peserta' }));
  expect(deactivateParticipant).not.toHaveBeenCalled();
  const deactivateDialog = within(
    screen.getByRole('dialog', { name: 'Nonaktifkan peserta?' }),
  );
  await user.click(
    deactivateDialog.getByRole('button', { name: 'Ya, nonaktifkan' }),
  );
  expect(await screen.findByText('Peserta sudah dinonaktifkan.')).toBeTruthy();
  expect(deactivateParticipant).toHaveBeenCalledWith(eventId, pid);
  await user.click(screen.getByRole('button', { name: 'Detail' }));
  const detail = within(screen.getByRole('dialog', { name: 'Detail peserta' }));
  expect(detail.queryByRole('combobox')).toBeNull();
  expect(
    detail.getByText('Peserta ini tidak aktif dan tidak bisa masuk kelompok.'),
  ).toBeTruthy();
  expect(detail.queryByRole('button', { name: 'Aktifkan kembali' })).toBeNull();
  await user.click(detail.getByRole('button', { name: 'Tutup dialog' }));
  await user.click(select);
  const reactivateButton = screen.getByRole('button', {
    name: 'Aktifkan kembali',
  });
  await user.click(reactivateButton);
  let reactivateDialog = within(
    screen.getByRole('dialog', { name: 'Aktifkan kembali peserta?' }),
  );
  await user.click(reactivateDialog.getByRole('button', { name: 'Batal' }));
  expect(reactivateParticipant).not.toHaveBeenCalled();
  await user.click(reactivateButton);
  reactivateDialog = within(
    screen.getByRole('dialog', { name: 'Aktifkan kembali peserta?' }),
  );
  await user.click(
    reactivateDialog.getByRole('button', { name: 'Ya, aktifkan' }),
  );
  expect(await screen.findByText('Peserta sudah aktif kembali.')).toBeTruthy();
  expect(reactivateParticipant).toHaveBeenCalledWith(eventId, pid);
  await user.click(screen.getByRole('button', { name: 'Detail' }));
  expect(
    screen.getByRole('combobox', { name: 'Kelompok sahabat' }),
  ).toBeTruthy();
});
it('opens the staff schedule with session leads from the dashboard', async () => {
  wrap(
    <Dashboard
      eventId={eventId}
      userId="admin"
      title="Mabit"
      agendaEvent={{
        slug: 'mabit-pemuda-depok',
        starts_at: '2026-12-31T11:15:00Z',
        ends_at: '2027-01-01T00:45:00Z',
      }}
    />,
  );
  await userEvent
    .setup()
    .click(await screen.findByRole('button', { name: 'Lihat susunan acara' }));
  const schedule = screen.getByRole('dialog', { name: 'Susunan acara mabit' });
  expect(within(schedule).getByText('Sekretariat')).toBeTruthy();
});
it('shows only the tasks for the chosen staff menu category', async () => {
  wrap(<Dashboard eventId={eventId} userId="admin" title="Mabit" />);
  const nav = within(
    await screen.findByRole('navigation', { name: 'Menu panitia' }),
  );
  expect(
    nav.getByRole('button', { name: 'Daftar peserta', current: 'page' }),
  ).toBeTruthy();
  expect(nav.queryByRole('button', { name: 'Penilaian' })).toBeNull();
  await userEvent.click(nav.getByRole('button', { name: 'Kegiatan' }));
  expect(
    nav.getByRole('button', { name: 'Misi & Lentera', current: 'page' }),
  ).toBeTruthy();
  expect(nav.getByRole('button', { name: /Penilaian/ })).toBeTruthy();
  expect(nav.queryByRole('button', { name: 'Check-in' })).toBeNull();
});
it('requires explicit confirmation after looking up a manual ticket', async () => {
  const user = userEvent.setup(),
    onChecked = vi.fn();
  const preview = {
    participantId: pid,
    fullName: 'Ahmad Farhan',
    nickname: 'Farhan',
    status: 'registered',
    checkedInAt: null,
    teamName: 'Salman Al-Farisi',
    alreadyCheckedIn: false,
  };
  vi.mocked(checkIn)
    .mockResolvedValueOnce(preview)
    .mockResolvedValueOnce({
      ...preview,
      status: 'checked_in',
      checkedInAt: '2026-11-14T09:00:00Z',
    });
  wrap(<CheckInPanel eventId={eventId} onChecked={onChecked} />);
  await user.type(
    screen.getByLabelText(/Atau ketik kode peserta/),
    'JS-TICKET:' + 'a'.repeat(64),
  );
  await user.click(screen.getByRole('button', { name: 'Cek tiket' }));
  expect(await screen.findByText('Ahmad Farhan')).toBeTruthy();
  expect(checkIn).toHaveBeenCalledExactlyOnceWith(
    eventId,
    'a'.repeat(64),
    false,
  );
  expect(onChecked).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: /Tandai sudah hadir/ }));
  await waitFor(() =>
    expect(checkIn).toHaveBeenLastCalledWith(eventId, 'a'.repeat(64), true),
  );
  await waitFor(() => expect(onChecked).toHaveBeenCalledOnce());
  expect(await screen.findByText('SUDAH TERCATAT HADIR')).toBeTruthy();
});
it('rejects unrelated QR/manual data before calling the backend', async () => {
  const user = userEvent.setup();
  wrap(<CheckInPanel eventId={eventId} onChecked={() => {}} />);
  await user.type(
    screen.getByLabelText(/Atau ketik kode peserta/),
    'not-a-ticket',
  );
  await user.click(screen.getByRole('button', { name: 'Cek tiket' }));
  expect(screen.getByRole('alert').textContent).toContain('8 huruf dan angka');
  expect(checkIn).not.toHaveBeenCalled();
});
it('accepts the short participant/recovery code for manual check-in and still requires confirmation', async () => {
  const user = userEvent.setup(),
    onChecked = vi.fn();
  vi.mocked(checkIn).mockResolvedValueOnce({
    participantId: pid,
    fullName: 'Ahmad Farhan',
    nickname: 'Farhan',
    status: 'registered',
    checkedInAt: null,
    teamName: null,
    alreadyCheckedIn: false,
  });
  wrap(<CheckInPanel eventId={eventId} onChecked={onChecked} />);
  await user.type(
    screen.getByLabelText(/Atau ketik kode peserta/),
    'abcd-efgh',
  );
  await user.click(screen.getByRole('button', { name: 'Cek tiket' }));
  expect(await screen.findByText('Ahmad Farhan')).toBeTruthy();
  expect(checkIn).toHaveBeenCalledExactlyOnceWith(eventId, 'ABCDEFGH', false);
  expect(onChecked).not.toHaveBeenCalled();
});
it('surfaces failed confirmation without claiming attendance success', async () => {
  const user = userEvent.setup();
  vi.mocked(checkIn)
    .mockResolvedValueOnce({
      participantId: pid,
      fullName: 'Ahmad Farhan',
      nickname: 'Farhan',
      status: 'registered',
      checkedInAt: null,
      teamName: null,
      alreadyCheckedIn: false,
    })
    .mockRejectedValueOnce(new Error('Koneksi terputus'));
  const onChecked = vi.fn();
  wrap(<CheckInPanel eventId={eventId} onChecked={onChecked} />);
  await user.type(
    screen.getByLabelText(/Atau ketik kode peserta/),
    'a'.repeat(64),
  );
  await user.click(screen.getByRole('button', { name: 'Cek tiket' }));
  await user.click(
    await screen.findByRole('button', { name: /Tandai sudah hadir/ }),
  );
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(onChecked).not.toHaveBeenCalled();
  expect(screen.queryByText('SUDAH TERCATAT HADIR')).toBeNull();
});
it('searches roster and submits a reasoned group assignment with the opened version', async () => {
  const user = userEvent.setup();
  vi.mocked(manageTeams).mockResolvedValue();
  wrap(<Dashboard eventId={eventId} userId="admin" title="Test" />);
  expect(await screen.findByText('Ahmad Farhan')).toBeTruthy();
  await user.type(screen.getByLabelText('Cari peserta'), 'unknown');
  expect(
    screen.getByText(
      'Belum ada yang cocok. Coba ubah pencarian atau pilihannya.',
    ),
  ).toBeTruthy();
  await user.clear(screen.getByLabelText('Cari peserta'));
  await user.click(screen.getByRole('button', { name: /Detail/ }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  await user.selectOptions(screen.getByLabelText('Kelompok sahabat'), teamId);
  await user.type(
    screen.getByLabelText('Kenapa masuk atau pindah kelompok ini?'),
    'Pembagian awal',
  );
  await user.click(screen.getByRole('button', { name: 'Tempatkan peserta' }));
  await waitFor(() =>
    expect(manageTeams).toHaveBeenCalledWith(eventId, 4, 'assign', {
      participantId: pid,
      teamId,
      reason: 'Pembagian awal',
    }),
  );
});
it('never exposes stale participant data after access fails', async () => {
  wrap(<Dashboard eventId={eventId} userId="admin" title="Test" />);
  expect(await screen.findByText('Ahmad Farhan')).toBeTruthy();
  vi.mocked(loadDashboard).mockRejectedValue(new Error('Akses dicabut'));
  await client.invalidateQueries({ queryKey: ['staff-dashboard'] });
  expect(await screen.findByText('Akses dicabut')).toBeTruthy();
  expect(screen.queryByText('Ahmad Farhan')).toBeNull();
});
