import { test as base, expect } from '@playwright/test';
import type { GameSnapshot } from '../../../src/features/game/api';

const teamId = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const missionId = '33333333-3333-4333-8333-333333333333';
const assignmentId = '44444444-4444-4444-8444-444444444444';
const submissionId = '55555555-5555-4555-8555-555555555555';
const reviewerId = '66666666-6666-4666-8666-666666666666';
export type ReviewRequest = {
  p_action: string;
  p_payload: {
    assignmentId: string;
    submissionId: string;
    decision: string;
    scores: Record<string, number>;
    observed: boolean;
    note: string;
  };
};
export const test = base.extend<{
  reviewApi: { configure(code: 1 | 3): void; commands: ReviewRequest[] };
}>({
  reviewApi: async ({ page }, use) => {
    const now = new Date().toISOString();
    const commands: ReviewRequest[] = [];
    const data: GameSnapshot = {
      eventTitle: 'Mabit UI',
      isAdmin: false,
      serverTime: now,
      gameVersion: 1,
      startedAt: now,
      mode: 'active',
      target: 133,
      total: 0,
      missions: [],
      teams: [
        {
          id: teamId,
          name: 'Salman Al-Farisi',
          operatorId: memberId,
          reviewerId,
          canSubmit: false,
          score: 0,
          members: [
            {
              id: memberId,
              nickname: 'Pengirim UI',
              checkedIn: true,
              hasAccount: true,
            },
          ],
        },
      ],
      assignments: [
        {
          id: assignmentId,
          missionId,
          teamId,
          version: 3,
          attempts: 1,
          state: 'submitted',
          opensAt: now,
          closesAt: new Date(Date.now() + 900_000).toISOString(),
          pausedAt: null,
          location: 'Pos UI',
          score: null,
          submissions: [
            {
              id: submissionId,
              revision: 1,
              answer: { text: 'Hasil diskusi kelompok' },
              submittedAt: now,
              reviews: [],
            },
          ],
        },
      ],
      reviewers: [],
      tasks: [],
      ledger: [],
    };
    const configure = (code: 1 | 3) => {
      data.missions = [
        {
          id: missionId,
          code,
          title: code === 1 ? 'Tiga Kesamaan' : 'Tujuh Poin Ilmu',
          instructions: 'Data sintetis browser',
          maxPoints: code === 1 ? 30 : 40,
          rubric:
            code === 1
              ? []
              : [
                  { key: 'action', label: 'Kelengkapan tujuh poin', max: 15 },
                  {
                    key: 'empathy',
                    label: 'Kesesuaian dengan materi ustadz',
                    max: 15,
                  },
                  {
                    key: 'inclusion',
                    label: 'Kejelasan rangkuman kelompok',
                    max: 10,
                  },
                ],
        },
      ];
    };
    configure(1);
    await page.route('http://127.0.0.1:54321/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const headers = { 'access-control-allow-origin': '*' };
      if (request.method() === 'OPTIONS') {
        await route.fulfill({
          status: 204,
          headers: {
            ...headers,
            'access-control-allow-headers': '*',
            'access-control-allow-methods': '*',
          },
        });
      } else if (path === '/auth/v1/token') {
        await route.fulfill({
          headers,
          json: {
            access_token: 'ui-reviewer-access-token',
            refresh_token: 'ui-reviewer-refresh-token',
            expires_in: 3600,
            token_type: 'bearer',
            user: {
              id: reviewerId,
              aud: 'authenticated',
              role: 'authenticated',
              email: 'reviewer@mabit.test',
              is_anonymous: false,
              app_metadata: { provider: 'email' },
              user_metadata: {},
              created_at: now,
            },
          },
        });
      } else if (
        path.endsWith('/get_public_event') ||
        path.endsWith('/get_staff_event')
      ) {
        await route.fulfill({
          headers,
          json: {
            id: 'd1c96752-6abe-45bb-8702-8d754ee3e815',
            slug: 'ui-smoke',
            title: 'Mabit UI',
            description: 'Data sintetis',
            location: 'Lokal',
            starts_at: null,
            ends_at: null,
            capacity: 100,
            registration_open: true,
            status: 'live',
            server_time: now,
          },
        });
      } else if (path.endsWith('/get_game_snapshot')) {
        await route.fulfill({ headers, json: data });
      } else if (path.endsWith('/game_command')) {
        const command = request.postDataJSON() as ReviewRequest;
        commands.push(command);
        // This stub tests browser request construction and post-save rendering.
        // Database scoring and permissions are asserted in FLOW-002.
        const assignment = data.assignments[0];
        assignment.state = 'completed';
        assignment.score = data.missions[0].rubric.length
          ? Object.values(command.p_payload.scores).reduce(
              (sum, score) => sum + score,
              0,
            )
          : 30;
        await route.fulfill({ headers, json: {} });
      } else {
        await route.abort('blockedbyclient');
        throw new Error('Unhandled reviewer smoke request: ' + path);
      }
    });
    await use({ configure, commands });
  },
});
export { expect };
