import {
  chromium,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';
import { test, expect } from '../../fixtures/local-event';
import { RegistrationPage } from '../../pages/registration.page';
import { loginStaff } from '../../pages/staff.page';
import { loadGame } from '../../../../src/features/game/api';
import { checked } from '../../../../scripts/local-runtime.mjs';
import { runSocialQuizJourney } from '../../support/social-quiz-journey';

test('JOURNEY-001 three participants complete registration, missions, quiz, perkenalan rankings and the event finale with admin and display browsers', async ({
  event,
}, testInfo) => {
  const headed = process.env.UI_JOURNEY_HEADED !== '0';
  const slowMo = Number(process.env.UI_JOURNEY_SLOW_MO ?? 250);
  const stepDelay = Number(process.env.UI_JOURNEY_STEP_DELAY ?? 750);
  const hold = Number(process.env.UI_JOURNEY_HOLD ?? (headed ? 10000 : 0));
  const browsers: Browser[] = [];
  const actors: { role: string; context: BrowserContext; page: Page }[] = [];
  let stage = 0;
  let completed = false;
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Journey verification account',
  );
  const game = () => loadGame(staff, event.id, true);
  const displayEmail = event.slug + '-display@mabit.test';
  const displayUser = checked(
    await event.runtime.admin.auth.admin.createUser({
      email: displayEmail,
      password: event.password,
      email_confirm: true,
    }),
    'Create isolated journey display',
  ).user;
  event.authUserIds.add(displayUser.id);
  checked(
    await event.runtime.admin.from('event_staff').insert({
      event_id: event.id,
      auth_user_id: displayUser.id,
      role: 'display',
      active: true,
    }),
    'Assign isolated display role',
  );

  async function phase(name: string, work: () => Promise<void>) {
    await test.step(name, async () => {
      console.log(`[journey] ${name}`);
      await work();
      stage++;
      for (const actor of actors)
        await testInfo.attach(`${stage}-${actor.role}`, {
          body: await actor.page.screenshot(),
          contentType: 'image/png',
        });
      // Playback pacing is user-configured; assertions still synchronize on UI state.
      if (stepDelay) await delay(stepDelay);
    });
  }
  try {
    for (const [index, role] of [
      'Participant',
      'Admin',
      'Display',
      'Participant-2',
      'Participant-3',
    ].entries()) {
      const browser =
        index > 2
          ? browsers[0]
          : await chromium.launch({
              headless: !headed,
              slowMo,
              args: [
                `--window-position=${(index % 3) * 480},${Math.floor(index / 3) * 180}`,
                '--window-size=640,900',
                '--disable-background-timer-throttling',
                '--disable-renderer-backgrounding',
                '--disable-backgrounding-occluded-windows',
              ],
            });
      if (index < 3) browsers.push(browser);
      const context = await browser.newContext({
        baseURL: String(testInfo.project.use.baseURL),
        viewport: { width: 620, height: 780 },
        acceptDownloads: true,
      });
      await context.tracing.start({
        screenshots: true,
        snapshots: true,
        sources: true,
      });
      await context.addInitScript(
        (label) =>
          document.addEventListener('DOMContentLoaded', () => {
            document.title = label + ' | ' + document.title;
          }),
        role,
      );
      const page = await context.newPage();
      page.setDefaultTimeout(Math.max(15000, slowMo * 8 + 10000));
      actors.push({ role, context, page });
    }
    expect(new Set(browsers).size).toBe(3);
    expect(new Set(actors.map((actor) => actor.context)).size).toBe(5);
    const [participant, admin, display] = actors.map((actor) => actor.page);
    const participants = [participant, actors[3].page, actors[4].page].map(
      (page, index) => ({
        page,
        name: index
          ? `Peserta UI Tambahan ${index + 1}`
          : 'Peserta UI Otomatis',
        nickname: index ? `Sahabat UI ${index + 1}` : 'Sahabat UI',
        phone: `08123456789${index}`,
        id: '',
        code: '',
      }),
    );
    for (const { page } of participants)
      page.on('response', async (response) => {
        if (response.url().includes('/auth/v1/signup') && response.ok()) {
          const data = await response.json();
          if (data.user?.id) event.authUserIds.add(data.user.id);
        }
      });
    let participantId = '',
      teamId = '';
    await phase(
      'Open the fresh event in all five browser windows',
      async () => {
        for (const { page } of participants)
          await page.goto('/e/' + event.slug);
        await loginStaff(admin, event.slug, event);
        await display.goto('/e/' + event.slug + '/display');
        await display.getByLabel('Email', { exact: true }).fill(displayEmail);
        await display
          .getByLabel('Kata sandi', { exact: true })
          .fill(event.password);
        await display
          .getByRole('button', { name: 'Masuk', exact: true })
          .click();
        await expect(display.locator('.projector-content')).toHaveAttribute(
          'data-phase',
          'progress',
        );
        expect(
          checked(
            await event.runtime.admin
              .from('participants')
              .select('id')
              .eq('event_id', event.id),
            'Fresh event participants',
          ),
        ).toHaveLength(0);
      },
    );
    await phase(
      'Three participants register and download their personal tickets',
      async () => {
        for (const person of participants) {
          const { page: participant } = person;
          await participant.bringToFront();
          const registration = new RegistrationPage(participant);
          await registration.open(event.slug);
          await registration.fill(person.phone);
          await participant.getByLabel(/Nama lengkap/).fill(person.name);
          await participant.getByLabel(/Nama panggilan/).fill(person.nickname);
          await registration.review();
          const registered = participant.waitForResponse(
            (response) =>
              response.url().includes('/functions/v1/registration') &&
              response.request().method() === 'POST',
            { timeout: 60000 },
          );
          await registration.confirm();
          const response = await registered;
          expect(response.ok(), `Registration HTTP ${response.status()}`).toBe(
            true,
          );
          await expect(participant.locator('.recovery-box code')).toBeVisible();
          person.code = (
            await participant.locator('.recovery-box code').innerText()
          ).trim();
          const ticket = participant.waitForEvent('download');
          await participant
            .getByRole('button', { name: /Simpan tiket & kode peserta/ })
            .click();
          await (
            await ticket
          ).saveAs(testInfo.outputPath(`${person.nickname}-ticket.txt`));
          const record = checked(
            await event.runtime.admin
              .from('participants')
              .select('id,status')
              .eq('event_id', event.id)
              .eq('nickname', person.nickname)
              .single(),
            'Registered journey participant',
          );
          person.id = record.id;
          expect(record.status).toBe('registered');
        }
        participantId = participants[0].id;
        expect(new Set(participants.map((person) => person.id)).size).toBe(3);
        expect(new Set(participants.map((person) => person.code)).size).toBe(3);
      },
    );
    await phase('Admin previews the ticket and confirms check-in', async () => {
      for (const person of participants) {
        const { page: participant } = person;
        await admin.bringToFront();
        await admin
          .getByRole('button', { name: 'Check-in', exact: true })
          .click();
        await admin.getByLabel(/Atau ketik kode peserta/).fill(person.code);
        await admin
          .getByRole('button', { name: 'Cek tiket', exact: true })
          .click();
        await expect(
          admin.getByRole('heading', {
            name: person.name,
            exact: true,
          }),
        ).toBeVisible();
        await admin
          .getByRole('button', { name: 'Tandai sudah hadir', exact: true })
          .click();
        await expect(
          admin.getByText('SUDAH TERCATAT HADIR', { exact: true }),
        ).toBeVisible();
        await participant.reload();
        await expect(
          participant.getByRole('heading', {
            name: `Selamat datang, ${person.nickname}!`,
            exact: true,
          }),
        ).toBeVisible();
      }
    });
    await phase(
      'Admin creates teams, assigns all three participants and selects one operator',
      async () => {
        await admin.bringToFront();
        await admin
          .getByRole('button', { name: 'Kelompok peserta', exact: true })
          .click();
        await admin
          .getByRole('button', { name: 'Buat 6 kelompok awal', exact: true })
          .click();
        let dialog = admin.getByRole('dialog', {
          name: 'Buat kelompok awal',
          exact: true,
        });
        await dialog
          .getByLabel('Alasan perubahan')
          .fill('Pembagian kelompok untuk perjalanan lengkap UI');
        await dialog
          .getByRole('button', { name: 'Simpan perubahan', exact: true })
          .click();
        await expect(dialog).not.toBeVisible();
        const team = (await game()).teams.find(
          (t) => t.name === 'Salman Al-Farisi',
        )!;
        teamId = team.id;
        await admin.reload();
        for (const person of participants) {
          await admin
            .getByRole('row')
            .filter({ hasText: person.name })
            .getByRole('button', { name: 'Detail', exact: true })
            .click();
          dialog = admin.getByRole('dialog', {
            name: 'Detail peserta',
            exact: true,
          });
          await dialog.getByLabel('Kelompok sahabat').selectOption(teamId);
          await dialog
            .getByLabel('Kenapa masuk atau pindah kelompok ini?')
            .fill('Penempatan peserta perjalanan lengkap');
          await dialog
            .getByRole('button', { name: 'Tempatkan peserta', exact: true })
            .click();
          await expect(dialog).not.toBeVisible();
        }
        const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
        await nav
          .getByRole('button', { name: 'Kegiatan', exact: true })
          .click();
        await nav
          .getByRole('button', { name: 'Misi & Lentera', exact: true })
          .click();
        await admin
          .getByRole('button', { name: 'Siapkan lima misi utama', exact: true })
          .click();
        await expect(
          admin.getByRole('button', { name: 'Mulai permainan', exact: true }),
        ).toBeEnabled();
        await admin
          .getByText('Pengirim jawaban & pendamping kelompok', { exact: true })
          .click();
        const form = admin.locator('form').filter({
          has: admin.getByRole('heading', { name: team.name, exact: true }),
        });
        await form
          .getByRole('combobox', { name: /^Pengirim jawaban/ })
          .selectOption(participantId);
        await form
          .getByLabel('Alasan memilih petugas')
          .fill('Pengirim yang sudah hadir dan punya tiket');
        await form
          .getByRole('button', { name: 'Simpan pengirim jawaban', exact: true })
          .click();
        await expect
          .poll(
            async () =>
              (await game()).teams.find((t) => t.id === teamId)?.operatorId,
          )
          .toBe(participantId);
        await expect(
          admin
            .locator('.staff-game > .section-toolbar')
            .getByRole('button', { name: 'Muat ulang', exact: true }),
        ).toBeEnabled();
        await admin.getByText(/Tugas Misi 5/).click();
        await admin
          .getByLabel('Tugas baru', { exact: true })
          .fill('Rapikan perlengkapan kelompok setelah kegiatan bersama');
        await admin
          .getByRole('button', { name: 'Tambah tugas', exact: true })
          .click();
        await expect.poll(async () => (await game()).tasks.length).toBe(1);
        await admin
          .getByRole('button', { name: 'Mulai permainan', exact: true })
          .click();
        await admin
          .getByRole('dialog', { name: 'Mulai permainan', exact: true })
          .getByRole('button', {
            name: 'Mulai dan tetapkan target',
            exact: true,
          })
          .click();
        await expect.poll(async () => (await game()).startedAt).toBeTruthy();
      },
    );
    let total = 0;
    for (const code of [1, 2, 3, 4, 5]) {
      await phase(
        `Mission ${code}: admin opens, participant submits, admin approves, display updates`,
        async () => {
          const mission = (await game()).missions.find((m) => m.code === code)!;
          await admin.bringToFront();
          await admin
            .getByRole('tab', { name: new RegExp('^' + code + ' ') })
            .click();
          await admin
            .getByRole('button', {
              name: new RegExp(
                '^Buka Sesi ' + code + ' untuk 1 kelompok siap$',
              ),
            })
            .click();
          await participant.bringToFront();
          await participant.goto('/e/' + event.slug + '/game');
          await participant
            .getByRole('button', { name: 'Mulai misi', exact: true })
            .click();
          if (code === 1) {
            for (const [index, answer] of [
              'Suka membaca',
              'Suka belajar bersama',
              'Suka menolong teman',
            ].entries())
              await participant
                .getByLabel('Kesamaan ' + (index + 1), { exact: true })
                .fill(answer);
            for (const person of participants)
              await participant
                .getByRole('checkbox', { name: person.nickname, exact: true })
                .check();
          } else {
            if (code === 5) {
              const task = (await game()).tasks.find((t) => !t.assignmentId)!;
              await participant
                .getByLabel('Pilih tugas yang tersedia')
                .selectOption(task.id);
              await participant
                .getByRole('button', { name: 'Ambil tugas ini', exact: true })
                .click();
              await expect(
                participant.getByText('Tugas kelompok:', { exact: false }),
              ).toBeVisible();
            }
            await participant
              .locator('.mission-form textarea')
              .fill(
                code === 3
                  ? [1, 2, 3, 4, 5, 6, 7]
                      .map(
                        (n) =>
                          `${n}. Pelajaran ukhuwah dan tanggung jawab bersama`,
                      )
                      .join('\n')
                  : 'Kami membagi peran, berdiskusi bersama, melaksanakan tugas dengan aman, dan mencatat hasil serta pelajaran kelompok.',
              );
          }
          await participant
            .getByRole('button', { name: 'Kirim jawaban', exact: true })
            .click();
          await expect(
            participant.getByText(
              'Jawaban sudah masuk dan menunggu penilaian.',
              { exact: true },
            ),
          ).toBeVisible();
          expect((await game()).total).toBe(total);
          await admin.bringToFront();
          const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
          await nav.getByRole('button', { name: /^Penilaian/ }).click();
          await admin
            .getByRole('button', { name: new RegExp('Nilai Sesi ' + code) })
            .click();
          for (const [index, rubric] of mission.rubric.entries())
            await admin
              .locator('.review-form input[type=number]')
              .nth(index)
              .fill(String(rubric.max));
          await admin
            .getByRole('checkbox', { name: /Saya sudah cek kiriman/ })
            .check();
          await admin
            .getByRole('button', {
              name: `Selesaikan misi & tambah ${mission.maxPoints} Lentera`,
              exact: true,
            })
            .click();
          total += mission.maxPoints;
          await expect.poll(async () => (await game()).total).toBe(total);
          await expect(
            admin.getByRole('heading', {
              name: '0 kiriman menunggu',
              exact: true,
            }),
          ).toBeVisible();
          await nav
            .getByRole('button', { name: 'Misi & Lentera', exact: true })
            .click();
          await admin
            .getByRole('tab', { name: new RegExp('^' + code + ' ') })
            .click();
          await admin
            .getByRole('button', {
              name: `Akhiri Sesi ${code} untuk semua kelompok`,
              exact: true,
            })
            .click();
          await admin
            .getByRole('dialog', { name: `Akhiri Sesi ${code}`, exact: true })
            .getByRole('button', {
              name: 'Akhiri sesi untuk semua kelompok',
              exact: true,
            })
            .click();
          await expect
            .poll(
              async () =>
                (await game()).sessions?.find((s) => s.missionId === mission.id)
                  ?.endedAt,
            )
            .toBeTruthy();
          await display.bringToFront();
          await expect(
            display.getByRole('progressbar', {
              name: 'Progres target Lentera',
              exact: true,
            }),
          ).toHaveAttribute('value', String(total));
          const snapshot = await game();
          expect(snapshot.ledger).toHaveLength(code);
          const assignment = snapshot.assignments.find(
            (a) => a.teamId === teamId && a.missionId === mission.id,
          )!;
          expect(assignment.submissions).toHaveLength(1);
          expect(assignment.submissions[0].reviews).toHaveLength(1);
          expect(assignment.score).toBe(mission.maxPoints);
        },
      );
    }
    expect(total).toBe(190);
    await runSocialQuizJourney({
      participants,
      admin,
      display,
      event,
      staff,
      phase,
    });
    expect((await game()).total, 'Quiz points stay separate from Lentera').toBe(
      total,
    );
    await phase(
      'Participant receives the puzzle fragment and admin publishes the keepsakes',
      async () => {
        await admin.bringToFront();
        const nav = admin.getByRole('navigation', { name: 'Menu panitia' });
        await nav.getByRole('button', { name: 'Penutup', exact: true }).click();
        await nav
          .getByRole('button', { name: 'Sesi Penutup', exact: true })
          .click();
        const message =
          'Setiap langkah kecil menguatkan persaudaraan kita bersama.';
        await admin
          .getByLabel('Pesan panitia di Pesan & Kartu Kenangan')
          .fill(message);
        await admin
          .getByRole('button', { name: 'Simpan pesan penutup', exact: true })
          .click();
        await admin
          .getByRole('button', {
            name: 'Mulai Susun Pesan Bersama',
            exact: true,
          })
          .click();
        await display.bringToFront();
        await expect(display.locator('.projector-content')).toHaveAttribute(
          'data-phase',
          'puzzle',
        );
        await participant.bringToFront();
        await participant.goto('/e/' + event.slug + '/game');
        await participant
          .getByRole('button', { name: 'Ambil potongan kelompok', exact: true })
          .click();
        await expect(
          participant.locator('.personal-fragment blockquote'),
        ).toBeVisible();
        await admin.bringToFront();
        await admin
          .getByRole('button', { name: 'Muat ulang sesi penutup', exact: true })
          .click();
        await admin
          .getByRole('button', { name: 'Selesaikan susunan', exact: true })
          .click();
        await admin
          .getByRole('button', {
            name: 'Buka Pesan & Kartu Kenangan untuk peserta',
            exact: true,
          })
          .click();
        await admin
          .getByRole('dialog')
          .getByRole('button', {
            name: 'Buka dan tampilkan di proyektor',
            exact: true,
          })
          .click();
        await display.bringToFront();
        await expect(display.locator('.projector-content')).toHaveAttribute(
          'data-phase',
          'unlocked',
        );
        await expect(display.locator('.projection-card-message')).toContainText(
          message,
        );
        for (const person of participants) {
          await person.page.bringToFront();
          await person.page.goto('/e/' + event.slug + '/capsule');
          const card = person.page.waitForEvent('download');
          await person.page
            .getByRole('button', { name: 'Unduh kartu kenangan', exact: true })
            .click();
          await (
            await card
          ).saveAs(testInfo.outputPath(`${person.nickname}-card.png`));
        }
        expect(
          checked(
            await event.runtime.admin
              .from('capsule_awards')
              .select('participant_id')
              .eq('event_id', event.id),
            'Journey awards',
          ),
        ).toEqual(
          expect.arrayContaining(
            participants.map((person) => ({ participant_id: person.id })),
          ),
        );
      },
    );
    await phase(
      'Admin schedules the end; the clock finishes the event and participant activities close',
      async () => {
        await admin.bringToFront();
        await admin.locator('.event-console > summary').click();
        const currentRow = admin.locator(
          '.event-list > li[aria-current="true"]',
        );
        await currentRow
          .getByRole('button', { name: 'Ubah jadwal', exact: true })
          .click();
        const dialog = admin.getByRole('dialog', {
          name: 'Ubah acara',
          exact: true,
        });
        const end =
          Math.ceil((Date.now() + 90000 + slowMo * 20) / 60000) * 60000;
        const wib = (time: number) =>
          new Date(time + 7 * 3600000).toISOString().slice(0, 16);
        await dialog
          .getByLabel('Nama acara', { exact: true })
          .fill('Mabit UI Perjalanan Selesai');
        await dialog
          .getByLabel('Mulai (WIB)', { exact: true })
          .fill(wib(Date.now() - 3600000));
        await dialog
          .getByLabel('Selesai (WIB)', { exact: true })
          .fill(wib(end));
        await dialog
          .getByRole('button', { name: 'Simpan acara', exact: true })
          .click();
        await expect(dialog).not.toBeVisible();
        await expect(
          admin.getByRole('heading', {
            name: 'Mabit UI Perjalanan Selesai',
            level: 1,
            exact: true,
          }),
        ).toBeVisible();
        await participant.goto('/e/' + event.slug + '/game');
        await participant.bringToFront();
        console.log(
          `[journey] Waiting for the scheduled finish at ${new Date(end).toISOString()} (local event-clock worker).`,
        );
        await expect(
          participant.getByRole('heading', {
            name: 'Acara sudah usai',
            exact: true,
          }),
        ).toBeVisible({ timeout: Math.max(30000, end - Date.now() + 30000) });
        await expect
          .poll(
            async () =>
              checked(
                await event.runtime.admin
                  .from('events')
                  .select('status,registration_open')
                  .eq('id', event.id)
                  .single(),
                'Journey finished state',
              ),
            { timeout: 30000 },
          )
          .toMatchObject({ status: 'finished', registration_open: false });
        await admin.bringToFront();
        await expect(
          currentRow.locator('.event-row-meta > span').first(),
        ).toHaveText('Selesai');
        await display.bringToFront();
        await expect(display.locator('.projector-content')).toHaveAttribute(
          'data-phase',
          'unlocked',
        );
        await participant
          .getByRole('link', { name: /Pesan & Kartu Kenangan/ })
          .click();
        await expect(
          participant.getByRole('button', {
            name: 'Unduh kartu kenangan',
            exact: true,
          }),
        ).toBeVisible();
        expect((await game()).ledger).toHaveLength(5);
        for (const person of participants.slice(1)) {
          await person.page.goto('/e/' + event.slug + '/game');
          await expect(
            person.page.getByRole('heading', {
              name: 'Acara sudah usai',
              exact: true,
            }),
          ).toBeVisible();
        }
      },
    );
    if (hold) await delay(hold);
    completed = true;
  } finally {
    const failed = !completed;
    for (const actor of actors) {
      if (failed && !actor.page.isClosed())
        await testInfo.attach(`failure-${actor.role}`, {
          body: await actor.page.screenshot().catch(() => Buffer.alloc(0)),
          contentType: 'image/png',
        });
      const path = failed
        ? testInfo.outputPath(`${actor.role}-trace.zip`)
        : undefined;
      await actor.context.tracing.stop(path ? { path } : {}).catch(() => {});
      if (path)
        await testInfo
          .attach(`${actor.role} trace`, {
            path,
            contentType: 'application/zip',
          })
          .catch(() => {});
    }
    await Promise.all(browsers.map((browser) => browser.close()));
  }
});
