import type { GameSnapshot, Assignment, Mission } from './api';
// Synthetic fixtures used by component tests only; never shown as live game data.
export const testTeamId = '11111111-1111-4111-8111-111111111111';
export const testMemberId = '22222222-2222-4222-8222-222222222222';
export const testMission: Mission = {
  id: '33333333-3333-4333-8333-333333333333',
  code: 3,
  title: 'Tujuh Poin Ilmu',
  instructions: 'Diskusikan bersama.',
  maxPoints: 40,
  rubric: [
    { key: 'action', label: 'Kelengkapan tujuh poin', max: 15 },
    { key: 'empathy', label: 'Kesesuaian dengan materi ustadz', max: 15 },
    { key: 'inclusion', label: 'Kejelasan rangkuman kelompok', max: 10 },
  ],
};
export const testAssignment: Assignment = {
  id: '44444444-4444-4444-8444-444444444444',
  missionId: testMission.id,
  teamId: testTeamId,
  version: 3,
  attempts: 1,
  state: 'submitted',
  opensAt: '2026-11-14T00:00:00Z',
  closesAt: '2026-11-14T00:15:00Z',
  pausedAt: null,
  location: 'Pos A',
  score: null,
  submissions: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      revision: 1,
      answer: { text: 'Ajak berbicara tanpa memaksa.' },
      submittedAt: '2026-11-14T00:05:00Z',
      reviews: [],
    },
  ],
};
export const testSnapshot: GameSnapshot = {
  isAdmin: false,
  serverTime: '2026-11-14T00:06:00Z',
  gameVersion: 2,
  startedAt: '2026-11-14T00:00:00Z',
  mode: 'active',
  target: 266,
  total: 0,
  missions: [testMission],
  teams: [
    {
      id: testTeamId,
      name: 'Salman Al-Farisi',
      operatorId: testMemberId,
      reviewerId: null,
      canSubmit: true,
      score: 0,
      members: [
        {
          id: testMemberId,
          nickname: 'Farhan',
          checkedIn: true,
          hasAccount: true,
        },
      ],
    },
  ],
  assignments: [testAssignment],
  tasks: [],
  reviewers: [],
  ledger: [],
};
