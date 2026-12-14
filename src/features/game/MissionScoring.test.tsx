// @vitest-environment jsdom
import React from 'react';
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  MissionScoreSummary,
  PendingMissionReviews,
  missionScoring,
} from './MissionScoring';
import { testSnapshot, testAssignment, testMission } from './game.fixtures';
afterEach(cleanup);
it('explains why an ended session without submissions earns no points', () => {
  const data = {
    ...testSnapshot,
    assignments: [
      {
        ...testAssignment,
        state: 'available' as const,
        sessionEndedAt: new Date().toISOString(),
        submissions: [],
      },
    ],
  };
  render(
    <MissionScoreSummary
      data={data}
      missionId={testMission.id}
      onReview={vi.fn()}
    />,
  );
  expect(
    screen.getByText('0 Lentera tercatat · 0/1 kelompok sudah dinilai'),
  ).toBeDefined();
  expect(screen.getByText(/1 kelompok belum mengirim jawaban/)).toBeDefined();
  expect(missionScoring(data, testMission.id).approved).toBe(0);
});
it('keeps earlier session submissions directly accessible from the review queue', async () => {
  const assignment = {
      ...testAssignment,
      sessionEndedAt: new Date().toISOString(),
    },
    data = { ...testSnapshot, assignments: [assignment] },
    onReview = vi.fn();
  render(<PendingMissionReviews data={data} onReview={onReview} />);
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: /Nilai Sesi 3/ }));
  expect(onReview).toHaveBeenCalledWith(assignment);
});
it('lists submitted answers oldest first and excludes work already reviewed', () => {
  const later = {
    ...testAssignment,
    id: 'later',
    teamId: 'team-b',
    submissions: [
      { ...testAssignment.submissions[0], submittedAt: '2026-11-14T00:10:00Z' },
    ],
  };
  render(
    <PendingMissionReviews
      data={{
        ...testSnapshot,
        teams: [
          ...testSnapshot.teams,
          { ...testSnapshot.teams[0], id: 'team-b', name: 'Kelompok Bilal' },
        ],
        assignments: [
          later,
          testAssignment,
          { ...later, id: 'completed', state: 'completed' },
        ],
      }}
      onReview={vi.fn()}
    />,
  );
  expect(
    screen.getByRole('heading', { name: '2 kiriman menunggu' }),
  ).toBeTruthy();
  expect(
    screen
      .getAllByRole('button', { name: /Nilai Sesi/ })
      .map((button) => button.getAttribute('aria-label')),
  ).toEqual([
    'Nilai Sesi 3 · Salman Al-Farisi',
    'Nilai Sesi 3 · Kelompok Bilal',
  ]);
});
