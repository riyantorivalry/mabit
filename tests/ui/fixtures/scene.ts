import { test as base, expect } from '@playwright/test';
import type { QuizSnapshot } from '../../../src/features/quiz/api';
import type { RequiredData } from '../../../src/features/quiz/requiredApi';
import type {
  CapsuleSnapshot,
  DisplaySnapshot,
  FinaleSnapshot,
} from '../../../src/features/finale/api';
import type { Book } from '../../../src/features/memory/api';
import type { GameSnapshot } from '../../../src/features/game/api';
export const id = (n: number) =>
  n.toString(16).padStart(8, '0') + '-0000-4000-8000-000000000000';
type Body = Record<string, any>;
export const test = base.extend<{ scene: ReturnType<typeof makeScene> }>({
  scene: async ({ page }, use) => {
    const scene = makeScene();
    await page.route('http://127.0.0.1:54321/**', async (route) => {
      const request = route.request(),
        path = new URL(request.url()).pathname;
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
        return;
      }
      const name = path.split('/').at(-1)!;
      const body =
        request.method() === 'GET' ? {} : (request.postDataJSON() ?? {});
      scene.calls.push({ name, body });
      try {
        if (scene.failures[name]) {
          const message = scene.failures[name];
          delete scene.failures[name];
          throw new Error(message);
        }
        let data: unknown;
        if (path.startsWith('/rest/v1/rpc/')) {
          const handler = scene.handlers[name];
          if (!handler) throw new Error('UNHANDLED:' + name);
          data = await handler(body);
        } else if (path === '/rest/v1/participants')
          data = scene.attendee ? [scene.attendee] : [];
        else if (path === '/auth/v1/logout') data = {};
        else if (path === '/auth/v1/token' || path === '/auth/v1/signup')
          data = scene.session();
        else if (path === '/auth/v1/user') data = scene.session().user;
        else if (path === '/functions/v1/registration')
          data = await scene.handlers.registration(body);
        else if (path === '/functions/v1/staff-invitation')
          data = await scene.handlers.invitation(body);
        else throw new Error('UNHANDLED:' + path);
        await route.fulfill({ headers, json: data ?? null });
      } catch (error) {
        const message = String(error);
        if (message.includes('UNHANDLED:')) {
          await route.abort();
          throw error;
        }
        await route.fulfill({
          status: 400,
          headers,
          json: {
            code: String((error as Error).message),
            message: (error as Error).message,
          },
        });
      }
    });
    scene.authenticate = async (role = 'participant') => {
      const key =
        role === 'participant'
          ? 'sb-127-auth-token'
          : 'jejak-sahabat-' + role + '-auth';
      const session = scene.session(role);
      await page.addInitScript(
        ({ key, session }) =>
          localStorage.setItem(key, JSON.stringify(session)),
        { key, session },
      );
    };
    await use(scene);
  },
});
function makeScene() {
  const now = () => new Date().toISOString();
  const game: GameSnapshot = {
    isAdmin: false,
    serverTime: now(),
    gameVersion: 1,
    startedAt: now(),
    mode: 'active',
    total: 0,
    target: 133,
    missions: [],
    assignments: [],
    sessions: [],
    teams: [
      {
        id: id(30),
        name: 'Salman Al-Farisi',
        operatorId: id(3),
        reviewerId: id(2),
        canSubmit: true,
        score: 0,
        members: [
          {
            id: id(3),
            nickname: 'Sahabat UI',
            checkedIn: true,
            hasAccount: true,
          },
        ],
      },
    ],
    tasks: [],
    reviewers: [],
    ledger: [],
  };
  const quiz: QuizSnapshot = {
    canPlay: true,
    blockReason: null,
    serverTime: now(),
    clockOffset: 0,
    rankingState: 'live',
    rankingVersion: 1,
    score: 0,
    reviewOpen: false,
    themes: [
      {
        id: id(10),
        title: 'Tema UI',
        description: 'Tema sintetis',
        published: true,
        version: 1,
      },
    ],
    questions: [11, 12].map((n) => ({
      id: id(n),
      themeId: id(10),
      prompt: 'Pertanyaan UI ' + n,
      options: [
        'Pilihan pertama',
        'Pilihan kedua',
        'Pilihan ketiga',
        'Pilihan keempat',
      ],
      published: true,
      version: 1,
      hasAnswers: null,
      correctIndex: null,
      explanation: null,
      source: null,
      answer: null,
      attempt: null,
    })),
  };
  const required: RequiredData = {
    serverTime: now(),
    clockOffset: 0,
    reviewOpen: false,
    blockReason: null,
    quizzes: [],
  };
  const capsule: CapsuleSnapshot = {
    unlocked: false,
    message: null,
    expiresAt: null,
    award: null,
    survey: null,
  };
  const display: DisplaySnapshot = {
    title: 'Mabit UI',
    mode: 'active',
    phase: 'progress',
    serverTime: now(),
    total: 30,
    target: 133,
    teams: [{ name: 'Salman Al-Farisi', completed: 1, score: 30 }],
    fragments: [],
    solution: null,
    message: null,
    quizRankingState: 'live',
    quizLeaderboard: [{ rank: 1, nickname: 'Juara UI', score: 10, correct: 1 }],
  };
  const book: Book = {
    unlocked: false,
    identity: null,
    settings: {
      version: 1,
      intro: 'Cerita UI',
      activities: 'Lima misi',
      meaning: 'Belajar bersama',
    },
    photos: [],
    teams: [],
    participants: [],
    friends: [],
    photoContext: { teamId: null, canUploadGroup: false },
  };
  const scene = {
    event: {
      id: id(1),
      slug: 'ui-smoke',
      title: 'Mabit UI',
      description: 'Data sintetis',
      location: 'Lokal',
      starts_at: null as string | null,
      ends_at: null as string | null,
      capacity: 100,
      registration_open: true,
      status: 'live' as 'live' | 'finished' | 'archived' | 'draft',
      server_time: now(),
    },
    attendee: {
      id: id(3),
      nickname: 'Sahabat UI',
      status: 'checked_in',
      checked_in_at: now(),
    } as null | {
      id: string;
      nickname: string;
      status: string;
      checked_in_at: string | null;
    },
    quiz,
    required,
    capsule,
    display,
    book,
    game,
    finale: {
      version: 1,
      phase: 'waiting',
      mode: 'active',
      startedAt: null,
      completedAt: null,
      unlockedAt: null,
      total: 0,
      target: 133,
      message: 'Pesan penutup sintetis',
      solution: null,
      overrideReason: null,
      fragments: [],
    } as FinaleSnapshot,
    friends: {
      code: 'ABC123',
      canSubmit: true,
      blockReason: null as string | null,
      rankingState: 'live',
      count: 0,
      leaderboard: [] as Body[],
      entries: [] as Body[],
    },
    calls: [] as { name: string; body: Body }[],
    failures: {} as Record<string, string>,
    handlers: {} as Record<string, (body: Body) => unknown | Promise<unknown>>,
    authenticate: async (
      _role: 'participant' | 'staff' | 'display' = 'participant',
    ) => {},
    session: (role = 'participant') => ({
      access_token: 'ui-access-token',
      refresh_token: 'ui-refresh-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: {
        id: id(2),
        aud: 'authenticated',
        role: 'authenticated',
        is_anonymous: role === 'participant',
        email: 'ui@mabit.test',
        app_metadata: { provider: 'email' },
        user_metadata: {},
        created_at: now(),
      },
    }),
  };
  scene.handlers = {
    get_home_event_slug: () => scene.event.slug,
    get_managed_events: () => ({ canCreate: true, events: [] }),
    get_staff_dashboard_page: () => ({
      rosterVersion: 1,
      participants: [],
      teams: [],
      stats: { total: 0, checked: 0, unassigned: 0 },
      filteredTotal: 0,
    }),
    get_event_staff: () => ({ version: 1, members: [] }),
    list_staff_invitations: () => [],
    get_event_agenda: () => ({ version: 1, items: [] }),
    get_event_feedback: () => ({ total: 0, pending: 0, items: [] }),
    get_public_event: () => ({ ...scene.event, server_time: now() }),
    get_staff_event: () => ({ ...scene.event, server_time: now() }),
    get_my_team: () => null,
    get_game_snapshot: () => ({ ...game, serverTime: now() }),
    game_command: (body) => {
      const assignment = game.assignments.find(
        (a) => a.id === body.p_payload.assignmentId,
      );
      if (body.p_action === 'start' && assignment)
        assignment.state = 'in_progress';
      if (body.p_action === 'submit' && assignment) {
        assignment.state = 'submitted';
        assignment.submissions.push({
          id: id(50),
          revision: 1,
          answer: body.p_payload.answer,
          submittedAt: now(),
          reviews: [],
        });
      }
      if (body.p_action === 'claim')
        game.tasks[0].assignmentId = body.p_payload.assignmentId;
    },
    get_finale_snapshot: () => ({ ...scene.finale, mode: game.mode }),
    get_my_portrait: () => null,
    get_current_activity: () => null,
    get_participant_activity: () => null,
    get_required_quiz_snapshot: () => ({ ...required, serverTime: now() }),
    get_quiz_snapshot: () => ({ ...quiz, serverTime: now() }),
    get_quiz_leaderboard: () => [],
    start_quiz_question: (body) => {
      const q = quiz.questions.find((q) => q.id === body.p_question)!;
      q.attempt ??= {
        startedAt: now(),
        expiresAt: new Date(Date.now() + 10000).toISOString(),
        expired: false,
      };
      return { ...quiz, serverTime: now() };
    },
    answer_quiz: (body) => {
      const q = quiz.questions.find((q) => q.id === body.p_question)!;
      q.answer = {
        selectedIndex: body.p_selected,
        correct: null,
        points: null,
      };
      quiz.score += 10;
    },
    get_friend_snapshot: () => scene.friends,
    add_acquaintance: (body) => {
      const p = body.p_payload;
      scene.friends.entries.push({ ...p, id: id(20), createdAt: now() });
      scene.friends.count = 1;
    },
    get_capsule: () => capsule,
    get_capsule_snapshot: () => capsule,
    get_display_snapshot: () => display,
    get_memory_snapshot: () => book,
    get_mabit_trail: () => ({
      route: null,
      teamRoutes: {},
      routeTeams: [],
      locked: false,
      visits: [],
      groups: [],
    }),
    manage_memory: () => null,
    get_my_feedback: () => null,
    save_my_feedback: () => null,
    finale_command: () => null,
    registration: () => {
      throw new Error('RECOVERY_FAILED');
    },
    invitation: () => {
      throw new Error('INVITATION_UNAVAILABLE');
    },
  };
  return scene;
}
export type Scene = ReturnType<typeof makeScene>;
export { expect };
