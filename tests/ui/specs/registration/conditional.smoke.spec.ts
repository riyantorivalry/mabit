import { test, expect, id } from '../../fixtures/scene';
import { RegistrationPage } from '../../pages/registration.page';
for (const studying of [false, true])
  for (const working of [false, true]) {
    test(
      'REG-status-' +
        studying +
        '-' +
        working +
        ' @P0 stores only enabled conditional values',
      async ({ page, scene }) => {
        await scene.authenticate();
        scene.attendee = null;
        scene.handlers.registration = () => {
          scene.attendee = {
            id: id(3),
            nickname: 'Sahabat UI',
            status: 'registered',
            checked_in_at: null,
          };
          return {
            participantId: id(3),
            ticketToken: 'a'.repeat(64),
            recoveryCode: 'ABCDEFGH',
          };
        };
        const form = new RegistrationPage(page);
        await form.open('ui-smoke');
        await form.fill();
        await page.getByLabel(/Lagi kuliah/).check();
        await page.getByLabel(/Jurusan/).fill('Informatika');
        await page.getByLabel(/Nama kampus/).fill('Kampus UI');
        await page.getByLabel(/Lagi bekerja/).check();
        await page.getByLabel(/^Pekerjaan/).fill('Pengembang');
        if (!studying) await page.getByLabel(/Lagi kuliah/).uncheck();
        if (!working) await page.getByLabel(/Lagi bekerja/).uncheck();
        await form.review();
        await form.confirm();
        await expect(page).toHaveURL(/\/ticket$/);
        const sent = scene.calls.find((c) => c.name === 'registration')!.body
          .form;
        expect(sent.isStudying).toBe(studying);
        expect(sent.isWorking).toBe(working);
        expect(sent.studyMajor).toBe(studying ? 'Informatika' : null);
        expect(sent.institution).toBe(studying ? 'Kampus UI' : null);
        expect(sent.occupation).toBe(working ? 'Pengembang' : null);
      },
    );
  }
test('REG-closed @P0 closed registration offers recovery and no form', async ({
  page,
  scene,
}) => {
  scene.attendee = null;
  scene.event.registration_open = false;
  await page.goto('/e/ui-smoke');
  await expect(
    page.getByRole('heading', {
      name: 'Pendaftaran sedang ditutup.',
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.getByLabel(/Nama lengkap/)).toHaveCount(0);
});
test('NAV-retry failed home lookup can be retried', async ({ page, scene }) => {
  scene.failures.get_home_event_slug = 'NETWORK_ERROR';
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText(
    'Info acara belum bisa dimuat',
  );
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page).toHaveURL(/\/e\/ui-smoke$/);
});
