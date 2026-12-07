// @vitest-environment jsdom
import React from 'react';
import { afterEach, it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewForm, CorrectionForm } from './StaffGamePanel';
import { MissionAnswer } from './ParticipantGame';
import { Energy } from './GameShared';
import { readMissionDraft, clearParticipantDrafts } from './drafts';
import {
  testMission as mission,
  testAssignment as assignment,
  testSnapshot as data,
  testMemberId,
} from './game.fixtures';
afterEach(cleanup);
it('R09 restores a draft only for its event, identity and assignment, and removes expired drafts', async () => {
  clearParticipantDrafts();
  const scope = 'event:identity:assignment',
    send = vi.fn();
  const props = {
    assignment: {
      ...assignment,
      state: 'in_progress' as const,
      submissions: [],
    },
    mission,
    data,
    pending: false,
    send,
  };
  const view = render(<MissionAnswer {...props} draftScope={scope} />);
  const label = 'Tulis 7 poin penting materi yang disampaikan ustadz';
  await userEvent.setup().type(screen.getByLabelText(label), 'Draf tetap ada');
  view.unmount();
  expect(readMissionDraft(scope)?.text).toBe('Draf tetap ada');
  expect(readMissionDraft('acara-lain:identity:assignment')).toBeNull();
  const second = render(<MissionAnswer {...props} draftScope={scope} />);
  expect((screen.getByLabelText(label) as HTMLTextAreaElement).value).toBe(
    'Draf tetap ada',
  );
  second.unmount();
  sessionStorage.setItem(
    'mabit-draft:' + scope,
    JSON.stringify({ ...readMissionDraft(scope), expiresAt: Date.now() - 1 }),
  );
  expect(readMissionDraft(scope)).toBeNull();
  clearParticipantDrafts();
});
it('collects bounded rubric values and observation before approving a specific submission', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <ReviewForm
      assignment={assignment}
      mission={mission}
      send={send}
      pending={false}
    />,
  );
  for (const [label, value] of [
    ['Kelengkapan tujuh poin', '15'],
    ['Kesesuaian dengan materi ustadz', '12'],
    ['Kejelasan rangkuman kelompok', '8'],
  ]) {
    const field = screen.getByLabelText(new RegExp(label));
    await user.clear(field);
    await user.type(field, value);
  }
  await user.click(
    screen.getByRole('button', { name: /Selesaikan misi & tambah 35/ }),
  );
  expect(send).not.toHaveBeenCalled();
  await user.click(screen.getByLabelText(/Saya sudah cek/));
  await user.click(
    screen.getByRole('button', { name: /Selesaikan misi & tambah 35/ }),
  );
  expect(send).toHaveBeenCalledWith({
    action: 'review',
    version: 3,
    payload: expect.objectContaining({
      assignmentId: assignment.id,
      submissionId: assignment.submissions[0].id,
      decision: 'approve',
      observed: true,
      scores: { action: 15, empathy: 12, inclusion: 8 },
    }),
  });
});
it('requires a revision note, without adding any rubric score', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <ReviewForm
      assignment={assignment}
      mission={mission}
      send={send}
      pending={false}
    />,
  );
  await user.selectOptions(screen.getByLabelText('Keputusan'), 'revise');
  await user.click(
    screen.getByRole('button', { name: 'Kirim catatan perbaikan' }),
  );
  expect(send).not.toHaveBeenCalled();
  await user.type(
    screen.getByLabelText(/Catatan petugas/),
    'Jelaskan cara memberi pilihan.',
  );
  await user.click(
    screen.getByRole('button', { name: 'Kirim catatan perbaikan' }),
  );
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      payload: expect.objectContaining({
        decision: 'revise',
        scores: {},
        note: 'Jelaskan cara memberi pilihan.',
      }),
    }),
  );
});
it('sends all three similarities and the selected team member, without claiming immediate completion', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <MissionAnswer
      assignment={{ ...assignment, state: 'in_progress', submissions: [] }}
      mission={{ ...mission, code: 1 }}
      data={data}
      pending={false}
      send={send}
    />,
  );
  for (let i = 1; i <= 3; i++)
    await user.type(screen.getByLabelText('Kesamaan ' + i), 'Kesamaan ' + i);
  await user.click(screen.getByLabelText('Farhan'));
  await user.click(screen.getByRole('button', { name: 'Kirim jawaban' }));
  expect(send).toHaveBeenCalledWith({
    action: 'submit',
    version: 3,
    payload: {
      assignmentId: assignment.id,
      answer: {
        similarities: ['Kesamaan 1', 'Kesamaan 2', 'Kesamaan 3'],
        members: [testMemberId],
      },
    },
  });
  expect(screen.queryByText('Selesai')).toBeNull();
});
it('requires an exclusive care-task claim before a completion report', async () => {
  const user = userEvent.setup(),
    send = vi.fn(),
    taskId = '66666666-6666-4666-8666-666666666666';
  render(
    <MissionAnswer
      assignment={{ ...assignment, state: 'in_progress', submissions: [] }}
      mission={{ ...mission, code: 5 }}
      data={{
        ...data,
        tasks: [{ id: taskId, description: 'Menata alat', assignmentId: null }],
      }}
      pending={false}
      send={send}
    />,
  );
  expect(
    (
      screen.getByRole('button', {
        name: 'Kirim jawaban',
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  await user.selectOptions(
    screen.getByLabelText('Pilih tugas yang tersedia'),
    taskId,
  );
  await user.click(screen.getByRole('button', { name: 'Ambil tugas ini' }));
  expect(send).toHaveBeenCalledWith({
    action: 'claim',
    version: 3,
    payload: { assignmentId: assignment.id, taskId },
  });
});
it('prefills the last answer for a revision and keeps server-controlled version', () => {
  render(
    <MissionAnswer
      assignment={{ ...assignment, state: 'in_progress' }}
      mission={mission}
      data={data}
      pending={false}
      send={() => {}}
    />,
  );
  expect(
    (
      screen.getByLabelText(
        'Tulis 7 poin penting materi yang disampaikan ustadz',
      ) as HTMLTextAreaElement
    ).value,
  ).toBe('Ajak berbicara tanpa memaksa.');
});
it('records a reasoned correction instead of altering a displayed score directly', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  render(
    <CorrectionForm
      assignment={{ ...assignment, state: 'completed', score: 40 }}
      mission={mission}
      send={send}
      pending={false}
    />,
  );
  await user.clear(screen.getByLabelText(/Nilai baru/));
  await user.type(screen.getByLabelText(/Nilai baru/), '30');
  await user.type(
    screen.getByLabelText('Alasan mengubah nilai'),
    'Koreksi hasil pengamatan',
  );
  await user.click(screen.getByRole('button', { name: 'Simpan nilai baru' }));
  expect(send).toHaveBeenCalledWith({
    action: 'correct',
    version: 3,
    payload: {
      assignmentId: assignment.id,
      score: 30,
      note: 'Koreksi hasil pengamatan',
    },
  });
});
it('hides the cooperative score during quiet mode for participants', () => {
  render(
    <Energy data={{ ...data, mode: 'quiet', total: null, target: null }} />,
  );
  expect(screen.getByText('Waktunya hening.')).toBeTruthy();
  expect(screen.queryByText('LENTERA KEBERSAMAAN')).toBeNull();
});
it('preserves an in-memory draft through pause/resume while disabling input during quiet mode', async () => {
  const user = userEvent.setup(),
    send = vi.fn();
  const a = { ...assignment, state: 'in_progress' as const, submissions: [] };
  const view = render(
    <MissionAnswer
      assignment={a}
      mission={mission}
      data={data}
      pending={false}
      send={send}
    />,
  );
  await user.type(
    screen.getByLabelText(
      'Tulis 7 poin penting materi yang disampaikan ustadz',
    ),
    'Draf kelompok',
  );
  view.rerender(
    <MissionAnswer
      assignment={{ ...a, version: 4 }}
      mission={mission}
      data={{ ...data, mode: 'quiet' }}
      pending={false}
      send={send}
    />,
  );
  const field = screen.getByLabelText(
    'Tulis 7 poin penting materi yang disampaikan ustadz',
  ) as HTMLTextAreaElement;
  expect(field.value).toBe('Draf kelompok');
  expect(field.matches(':disabled')).toBe(true);
  view.rerender(
    <MissionAnswer
      assignment={{ ...a, version: 5 }}
      mission={mission}
      data={data}
      pending={false}
      send={send}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Kirim jawaban' }));
  expect(send).toHaveBeenCalledWith(
    expect.objectContaining({
      version: 5,
      payload: { assignmentId: a.id, answer: { text: 'Draf kelompok' } },
    }),
  );
});
