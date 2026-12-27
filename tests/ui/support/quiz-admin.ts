import type { Page } from '@playwright/test';
import { id, type Scene } from '../fixtures/scene';

export async function openQuizAdmin(
  page: Page,
  tab: 'Kuis pribadi' | 'Kuis wajib',
  slug = 'ui-smoke',
) {
  await page.goto(`/e/${slug}/staff`);
  const nav = page.getByRole('navigation', { name: 'Menu panitia' });
  await nav.getByRole('button', { name: 'Kegiatan', exact: true }).click();
  await nav.getByRole('button', { name: tab, exact: true }).click();
}

export function quizAdminScene(scene: Scene) {
  scene.game.isAdmin = true;
  for (const question of scene.quiz.questions)
    Object.assign(question, {
      correctIndex: 0,
      explanation: 'Pembahasan sintetis untuk otomasi.',
      source: 'Rujukan sintetis https://example.test/rujukan',
      hasAnswers: false,
    });
  scene.handlers.manage_quiz = (body) => {
    const payload = body.p_payload;
    if (body.p_action === 'theme') {
      Object.assign(
        scene.quiz.themes.find((t) => t.id === body.p_id)!,
        payload,
        { version: body.p_version + 1 },
      );
    } else if (body.p_id) {
      Object.assign(
        scene.quiz.questions.find((q) => q.id === body.p_id)!,
        payload,
        { version: body.p_version + 1 },
      );
    } else {
      scene.quiz.questions.push({
        ...scene.quiz.questions[0],
        ...payload,
        id: id(13),
        version: 1,
      });
    }
  };
  scene.handlers.manage_required_quiz = (body) => {
    if (body.p_action === 'create') {
      scene.required.quizzes.push({
        id: id(80),
        title: body.p_payload.title,
        note: body.p_payload.note,
        themeId: body.p_payload.themeId,
        state: 'draft',
        version: 1,
        openedAt: null,
        questionCount: body.p_payload.count,
        completed: 0,
        score: 0,
        canPlay: false,
        results: [],
        questions: structuredClone(
          body.p_payload.questionIds
            ? scene.quiz.questions.filter((q) =>
                body.p_payload.questionIds.includes(q.id),
              )
            : scene.quiz.questions.slice(0, body.p_payload.count),
        ),
      });
    } else {
      const quiz = scene.required.quizzes.find((q) => q.id === body.p_id)!;
      quiz.state = body.p_action === 'open' ? 'open' : 'closed';
      quiz.canPlay = body.p_action === 'open';
      quiz.version++;
    }
  };
}

export function requiredParticipantScene(scene: Scene) {
  scene.required.quizzes = [
    {
      id: id(80),
      title: 'Kajian UI',
      note: 'Cek pemahaman',
      themeId: id(10),
      state: 'open',
      version: 1,
      openedAt: new Date().toISOString(),
      questionCount: 2,
      completed: 0,
      score: 0,
      canPlay: true,
      questions: structuredClone(scene.quiz.questions),
      results: [],
    },
  ];
  scene.handlers.play_required_quiz = (body) => {
    const quiz = scene.required.quizzes[0];
    const question = quiz.questions.find((q) => q.id === body.p_item)!;
    if (body.p_action === 'start')
      question.attempt = {
        startedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 10000).toISOString(),
        expired: false,
      };
    return { ...scene.required, serverTime: new Date().toISOString() };
  };
}
