// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MissionTabs, { missionUnlocked } from './MissionTabs';
import { testAssignment, testMission } from './game.fixtures';
import type { Assignment } from './api';
afterEach(cleanup);
const missions = [1, 2, 3].map((code) => ({
  ...testMission,
  id: `mission-${code}`,
  code,
}));
it('R01 approval cannot unlock the next global stage before the event session ends', () => {
  const assignments = missions.map((m) => ({
    ...testAssignment,
    missionId: m.id,
    state: 'completed' as const,
  }));
  const sessions = missions.map((m) => ({
    missionId: m.id,
    openedAt: null,
    endedAt: null as string | null,
  }));
  const data = { missions, assignments, sessions };
  expect(missionUnlocked(missions[1], testAssignment.teamId, data)).toBe(false);
  sessions[0].endedAt = new Date().toISOString();
  expect(missionUnlocked(missions[1], testAssignment.teamId, data)).toBe(true);
  expect(missionUnlocked(missions[2], testAssignment.teamId, data)).toBe(false);
});
it('requires approval for the same team before the next mission opens', () => {
  const assignments: Assignment[] = missions.map((m) => ({
    ...testAssignment,
    missionId: m.id,
    state: 'locked' as const,
  }));
  const data = { missions, assignments };
  expect(missionUnlocked(missions[0], testAssignment.teamId, data)).toBe(true);
  expect(missionUnlocked(missions[1], testAssignment.teamId, data)).toBe(false);
  assignments[0] = {
    ...assignments[0],
    state: 'submitted',
  } as (typeof assignments)[number];
  expect(missionUnlocked(missions[1], testAssignment.teamId, data)).toBe(false);
  const approved = {
    ...data,
    assignments: assignments.map((a, i) =>
      i === 0 ? { ...a, state: 'completed' as const } : a,
    ),
  };
  expect(missionUnlocked(missions[1], testAssignment.teamId, approved)).toBe(
    true,
  );
  expect(missionUnlocked(missions[2], testAssignment.teamId, approved)).toBe(
    false,
  );
  expect(missionUnlocked(missions[1], 'another-team', approved)).toBe(false);
  const ended = {
    ...data,
    assignments: assignments.map((a, i) =>
      i === 0 ? { ...a, sessionEndedAt: new Date().toISOString() } : a,
    ),
  };
  expect(missionUnlocked(missions[1], testAssignment.teamId, ended)).toBe(true);
  expect(missionUnlocked(missions[2], testAssignment.teamId, ended)).toBe(
    false,
  );
});
it('disables later tabs and skips them during keyboard navigation', () => {
  const select = vi.fn();
  render(
    <MissionTabs
      id="test"
      missions={missions}
      selected={missions[0].id}
      onSelect={select}
      available={(m) => m.code < 3}
      caption={() => 'Siap'}
    />,
  );
  const tabs = screen.getAllByRole('tab') as HTMLButtonElement[];
  expect(tabs[2].disabled).toBe(true);
  fireEvent.keyDown(tabs[0], { key: 'End' });
  expect(select).toHaveBeenLastCalledWith(missions[1].id);
  expect(document.activeElement).toBe(tabs[1]);
});
