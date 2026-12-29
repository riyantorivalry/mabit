import { expect, type Page } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { LocalEvent } from '../fixtures/local-event';
import { loadQuiz } from '../../../src/features/quiz/api';
import { checked } from '../../../scripts/local-runtime.mjs';

type Person = { page: Page; nickname: string; id: string };

/** Real UI actions; backend access is read-only verification of this fixture event. */
export async function runSocialQuizJourney({
  participants,
  admin,
  display,
  event,
  staff,
  phase,
}: {
  participants: Person[];
  admin: Page;
  display: Page;
  event: LocalEvent;
  staff: SupabaseClient;
  phase: (name: string, work: () => Promise<void>) => Promise<void>;
}) {
  const codes: string[] = [];
  const friends = async () =>
    checked(
      await staff.rpc('get_friend_snapshot', {
        p_event: event.id,
        p_staff: true,
      }),
      'Journey friend snapshot',
    ) as {
      rankingState: string;
      leaderboard: { rank: number; nickname: string; count: number }[];
    };
  const expectedFriends = participants.slice(0, 2).map((p, index) => ({
    rank: index + 1,
    nickname: p.nickname,
    count: 2 - index,
  }));
  const expectedQuiz = participants.map((p, index) => ({
    rank: index + 1,
    nickname: p.nickname,
    score: (3 - index) * 10,
    correct: 3 - index,
  }));
  async function friendRows(page: Page) {
    await expect(page.locator('.friend-leaderboard > li')).toHaveCount(2);
    for (const [index, person] of expectedFriends.entries()) {
      const row = page.locator('.friend-leaderboard > li').nth(index);
      await expect(row).toContainText(`${person.rank}. ${person.nickname}`);
      await expect(row.locator('strong')).toHaveText(`${person.count} teman`);
    }
  }
  async function quizRows() {
    await expect(display.locator('.quiz-leaderboard li')).toHaveCount(3);
    for (const [index, person] of expectedQuiz.entries()) {
      const row = display.locator('.quiz-leaderboard li').nth(index);
      await expect(row.locator('.quiz-rank')).toHaveText(String(person.rank));
      await expect(row.locator('.quiz-nickname')).toHaveText(person.nickname);
      await expect(row.locator('strong')).toHaveText(`${person.score} poin`);
    }
  }
  await phase(
    'Perkenalan: three participants share codes and record introductions with consent',
    async () => {
      for (const { page } of participants) {
        await page.bringToFront();
        await page.goto(`/e/${event.slug}/friends`);
        await expect(page.locator('.friend-code code')).toHaveText(
          /^K-[A-Z0-9]{6}$/,
        );
        codes.push(
          (await page.locator('.friend-code code').innerText()).trim(),
        );
      }
      expect(new Set(codes).size).toBe(3);
      // Directed introductions produce distinct totals: 2, 1, 0. A duplicate is idempotent.
      for (const [from, to] of [
        [0, 1],
        [0, 2],
        [1, 2],
        [0, 1],
      ]) {
        const page = participants[from].page;
        await page.bringToFront();
        await page
          .getByRole('button', { name: 'Catat kenalan', exact: true })
          .click();
        const dialog = page.getByRole('dialog', {
          name: 'Siapa yang baru kamu kenal?',
          exact: true,
        });
        await dialog.getByLabel('Kode kenalan teman').fill(codes[to]);
        await dialog
          .getByLabel('Nama panggilan teman')
          .fill(participants[to].nickname);
        await dialog.getByLabel('Asal kota / komunitas').fill('Depok sintetis');
        await dialog.getByLabel('Hobi temanmu').fill('Membaca bersama');
        await dialog
          .getByLabel('Hal yang disukai', { exact: true })
          .fill('Belajar dan membantu teman');
        await dialog
          .getByLabel('Hal yang tidak disukai', { exact: true })
          .fill('Membuang sampah sembarangan');
        await dialog.getByRole('checkbox').check();
        await dialog
          .getByRole('button', { name: 'Simpan kenalan', exact: true })
          .click();
        await expect(dialog).not.toBeVisible();
        await expect(page.getByRole('status')).toContainText(
          'Kenalan sudah dicatat!',
        );
      }
      await expect
        .poll(async () => (await friends()).leaderboard)
        .toEqual(expectedFriends);
      for (const [index, { page }] of participants.entries()) {
        await page.reload();
        await expect(page.locator('.friends-count strong')).toHaveText(
          String(Math.max(0, 2 - index)),
        );
        await expect(page.locator('.friend-entry')).toHaveCount(
          Math.max(0, 2 - index),
        );
        if (index < 2)
          await expect(page.locator('.friend-entry').first()).toContainText(
            'Membaca bersama',
          );
        await friendRows(page);
      }
      await admin
        .getByRole('navigation', { name: 'Menu panitia' })
        .getByRole('button', { name: 'Rekap kenalan', exact: true })
        .click();
      await friendRows(admin);
    },
  );

  await phase(
    'Quiz: each participant answers three timed questions; scores rank 30, 20 and 10',
    async () => {
      const bank = await loadQuiz(staff, event.id, true);
      const theme = bank.themes.find(
        (t) =>
          t.published &&
          bank.questions.filter((q) => q.themeId === t.id && q.published)
            .length >= 3,
      )!;
      expect(theme).toBeTruthy();
      for (const [index, { page, id }] of participants.entries()) {
        await page.bringToFront();
        await page.goto(`/e/${event.slug}/quiz`);
        await page
          .locator('.quiz-theme')
          .filter({
            has: page.getByRole('heading', { name: theme.title, exact: true }),
          })
          .click();
        for (let question = 0; question < 3; question++) {
          if (question)
            await page
              .getByRole('button', { name: 'Lanjut', exact: true })
              .click();
          const card = page.locator('.quiz-question[data-timed="true"]');
          await expect(card).toBeVisible();
          const prompt = await card.locator('legend').innerText();
          const canonical = bank.questions.find((q) => q.prompt === prompt)!;
          expect(
            canonical,
            'Question is present in the staff bank',
          ).toBeTruthy();
          const option =
            canonical.options[
              (canonical.correctIndex! + (question < 3 - index ? 0 : 1)) % 4
            ];
          // Match answer text, since participant option order is randomized by the server.
          const [saved] = await Promise.all([
            page.waitForResponse(
              (r) =>
                r.url().endsWith('/rpc/answer_quiz') &&
                r.request().method() === 'POST',
            ),
            (async () => {
              await card
                .locator('.quiz-option')
                .filter({ has: page.getByText(option, { exact: true }) })
                .getByRole('radio')
                .check();
              await card
                .getByRole('button', { name: 'Kirim jawaban', exact: true })
                .click();
            })(),
          ]);
          expect(saved.ok()).toBe(true);
          await expect(page.locator('.quiz-score strong')).toHaveText(
            String(Math.min(question + 1, 3 - index) * 10),
          );
          await expect
            .poll(
              async () =>
                checked(
                  await event.runtime.admin
                    .from('quiz_answers')
                    .select('question_id')
                    .eq('event_id', event.id)
                    .eq('participant_id', id),
                  'Journey saved quiz answers',
                ).length,
            )
            .toBe(question + 1);
        }
      }
      expect(
        checked(
          await staff.rpc('get_quiz_leaderboard', { p_event: event.id }),
          'Journey quiz ranking',
        ),
      ).toEqual(expectedQuiz);
      await display.bringToFront();
      await display
        .getByRole('button', { name: 'Manual', exact: true })
        .click();
      await display
        .getByRole('button', { name: '10 besar kuis', exact: true })
        .click();
      await quizRows();
    },
  );

  await phase(
    'Admin hides both rankings, then announces and locks quiz and perkenalan results',
    async () => {
      await admin.bringToFront();
      await admin
        .getByRole('navigation', { name: 'Menu panitia' })
        .getByRole('button', { name: 'Kuis pribadi', exact: true })
        .click();
      await admin
        .getByRole('button', { name: 'Sembunyikan peringkat', exact: true })
        .click();
      await expect
        .poll(async () => (await friends()).rankingState)
        .toBe('hidden');
      await expect(display.locator('.quiz-leaderboard li')).toHaveCount(0);
      // Ranking-state changes return the projector to automatic event view.
      await expect(
        display.getByRole('button', { name: 'Otomatis', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      for (const { page } of participants) {
        await page.goto(`/e/${event.slug}/friends`);
        await expect(page.locator('.friend-leaderboard')).toHaveCount(0);
        await expect(
          page.getByText(
            'Peringkat disimpan dulu sampai pengumuman akhir, ya.',
          ),
        ).toBeVisible();
      }
      await admin
        .getByRole('button', { name: 'Umumkan dan kunci hasil', exact: true })
        .click();
      await admin
        .getByRole('dialog', {
          name: 'Umumkan dan kunci hasil kuis pribadi',
          exact: true,
        })
        .getByRole('button', { name: 'Umumkan dan kunci hasil', exact: true })
        .click();
      await expect
        .poll(async () => (await friends()).rankingState)
        .toBe('revealed');
      expect((await friends()).leaderboard).toEqual(expectedFriends);
      await display.reload();
      await expect(
        display.getByRole('button', { name: 'Otomatis', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await display
        .getByRole('button', { name: 'Manual', exact: true })
        .click();
      await display
        .getByRole('button', { name: '10 besar kuis', exact: true })
        .click();
      await expect(
        display.getByRole('heading', {
          name: 'Hasil akhir kuis pribadi',
          exact: true,
        }),
      ).toBeVisible();
      await quizRows();
      for (const [index, { page }] of participants.entries()) {
        await page.reload();
        await friendRows(page);
        await expect(
          page.getByRole('button', { name: 'Catat kenalan', exact: true }),
        ).toHaveAttribute('aria-disabled', 'true');
        await page.goto(`/e/${event.slug}/quiz`);
        await expect(page.locator('.quiz-score strong')).toHaveText(
          String((3 - index) * 10),
        );
        await expect(
          page.getByText(/Kuis sudah selesai dan skor akhir sudah dikunci/),
        ).toBeVisible();
        await page
          .locator('.quiz-theme')
          .filter({ hasText: /3\/.*soal selesai/ })
          .first()
          .click();
        await expect(page.locator('.quiz-result')).toBeVisible();
        await expect(page.locator('.quiz-option.correct')).toHaveCount(1);
        await expect(
          page.getByRole('button', { name: 'Kirim jawaban', exact: true }),
        ).toHaveCount(0);
      }
      await admin
        .getByRole('navigation', { name: 'Menu panitia' })
        .getByRole('button', { name: 'Rekap kenalan', exact: true })
        .click();
      await friendRows(admin);
      expect(
        checked(
          await staff.rpc('get_quiz_leaderboard', { p_event: event.id }),
          'Frozen journey quiz ranking',
        ),
      ).toEqual(expectedQuiz);
      await display
        .getByRole('button', { name: 'Lentera & pesan', exact: true })
        .click();
    },
  );
}
