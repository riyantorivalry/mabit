import { test, expect, id } from '../../fixtures/scene';
import { RegistrationPage } from '../../pages/registration.page';
test('REG-003 @P0 registration retry retains its request ID and only claims success after save', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.attendee = null;
  let attempts = 0;
  scene.handlers.registration = () => {
    if (++attempts === 1) throw new Error('RATE_LIMITED');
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
  await form.review();
  await form.confirm();
  await expect(page.getByRole('alert')).toContainText(
    'Terlalu banyak percobaan',
  );
  await expect(page).not.toHaveURL(/\/ticket$/);
  await form.confirm();
  await expect(page).toHaveURL(/\/ticket$/);
  const requests = scene.calls.filter((c) => c.name === 'registration');
  expect(requests).toHaveLength(2);
  expect(requests[0].body.requestId).toBe(requests[1].body.requestId);
  expect(requests[1].body.form.phone).toBe('+6281234567890');
});
test('EVT-003 @P0 an open activity is replaced when the event deadline is reached', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.event.ends_at = new Date(Date.now() + 4000).toISOString();
  await page.goto('/e/ui-smoke/friends');
  await expect(
    page.getByRole('heading', { name: 'Tambah teman, tambah cerita' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Acara sudah usai' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Catat kenalan', exact: true }),
  ).toHaveCount(0);
});
test('INV-accept new staff invitation validates password confirmation and removes secret fragment', async ({
  page,
  scene,
}) => {
  const token = 'b'.repeat(64);
  scene.handlers.invitation = (body) =>
    body.action === 'preview'
      ? {
          nickname: 'Petugas UI',
          slug: 'ui-smoke',
          role: 'facilitator',
          title: 'Mabit UI',
          phoneHint: '***7890',
          existing: false,
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        }
      : { phone: '+6281234567890', role: 'facilitator', slug: 'ui-smoke' };
  await page.goto('/undangan-panitia#' + token);
  await page
    .getByLabel('Buat kata sandi', { exact: true })
    .fill('Synthetic-password-1!');
  await page
    .getByLabel('Ulangi kata sandi', { exact: true })
    .fill('Different-password-1!');
  await page
    .getByRole('button', { name: 'Terima undangan', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Konfirmasi kata sandi belum cocok',
  );
  expect(
    scene.calls.filter(
      (c) => c.name === 'staff-invitation' && c.body.action === 'accept',
    ),
  ).toHaveLength(0);
  await page
    .getByLabel('Ulangi kata sandi', { exact: true })
    .fill('Synthetic-password-1!');
  await page
    .getByRole('button', { name: 'Terima undangan', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Undangan diterima', exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/undangan-panitia$/);
  await expect(
    page.getByRole('link', { name: 'Masuk ke Ruang Panitia' }),
  ).toHaveAttribute('href', '/e/ui-smoke/reviews?login=phone');
});
