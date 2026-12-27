import { test, expect, id } from '../../fixtures/scene';

test.beforeEach(async ({ page, scene }) => {
  scene.game.isAdmin = true;
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await page
    .getByRole('button', { name: 'Undangan Panitia', exact: true })
    .click();
});

test('INV-001 issue, renew and revoke an invitation updates its share link and history', async ({
  page,
  scene,
}) => {
  const rows: {
    id: string;
    nickname: string;
    phone: string;
    role: string;
    status: string;
    expiresAt: string;
  }[] = [];
  let issued = 0;
  scene.handlers.list_staff_invitations = () => rows;
  scene.handlers.invitation = (body) => {
    expect(body.action).toBe('issue');
    const row = {
      id: id(180),
      nickname: body.nickname,
      phone: '+6281234567890',
      role: body.role,
      status: 'pending',
      expiresAt: new Date(Date.now() + 48 * 3600000).toISOString(),
    };
    rows.splice(0, rows.length, row);
    return {
      id: row.id,
      phone: row.phone,
      token: (++issued === 1 ? 'a' : 'b').repeat(64),
    };
  };
  scene.handlers.revoke_staff_invitation = (body) => {
    expect(body.p_invitation).toBe(id(180));
    rows[0].status = 'revoked';
  };
  await page
    .getByRole('textbox', { name: 'Nama panggilan', exact: true })
    .fill('Panitia Sintetis');
  await page
    .getByRole('textbox', { name: 'Nomor HP WhatsApp', exact: true })
    .fill('081234567890');
  await page
    .getByRole('combobox', { name: 'Peran', exact: true })
    .selectOption('station_guard');
  await page
    .getByRole('button', { name: 'Buat undangan', exact: true })
    .click();
  const share = page.getByRole('textbox', {
    name: 'Pratinjau pesan',
    exact: true,
  });
  await expect(share).toHaveValue(
    new RegExp('undangan-panitia#' + 'a'.repeat(64)),
  );
  const link = page.getByRole('link', { name: 'Buka WhatsApp', exact: true });
  const href = new URL((await link.getAttribute('href'))!);
  expect(href.hostname).toBe('wa.me');
  expect(href.pathname).toBe('/6281234567890');
  expect(href.searchParams.get('text')).toContain('Penjaga pos');
  await expect(page.locator('.invitation-list')).toContainText(
    'Menunggu diterima',
  );
  await page
    .getByRole('button', { name: 'Buat link baru', exact: true })
    .click();
  await expect(share).toHaveValue(
    new RegExp('undangan-panitia#' + 'b'.repeat(64)),
  );
  await expect(share).not.toHaveValue(new RegExp('a'.repeat(64)));
  await expect(page.locator('.invitation-list > li')).toHaveCount(1);
  await page
    .getByRole('button', { name: 'Batalkan undangan', exact: true })
    .click();
  await expect(page.locator('.invitation-list')).toContainText('Dibatalkan');
  await expect(share).toHaveCount(0);
  await expect(link).toHaveCount(0);
});

test('INV-002 failed issue retains recoverable inputs and accepted invitations have no renewal action', async ({
  page,
  scene,
}) => {
  scene.handlers.list_staff_invitations = () => [
    {
      id: id(181),
      nickname: 'Sudah diterima',
      phone: '+6281234567891',
      role: 'display',
      status: 'accepted',
      expiresAt: new Date().toISOString(),
    },
  ];
  scene.handlers.invitation = () => ({
    id: id(182),
    phone: '+6281234567890',
    token: 'c'.repeat(64),
  });
  scene.failures['staff-invitation'] = 'RATE_LIMITED';
  const name = page.getByRole('textbox', {
    name: 'Nama panggilan',
    exact: true,
  });
  await name.fill('Panitia Ulang');
  await page
    .getByRole('textbox', { name: 'Nomor HP WhatsApp', exact: true })
    .fill('081234567890');
  await page
    .getByRole('button', { name: 'Buat undangan', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Terlalu banyak');
  await expect(name).toHaveValue('Panitia Ulang');
  await expect(
    page.getByRole('link', { name: 'Buka WhatsApp', exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Buat undangan', exact: true })
    .click();
  await expect(page.locator('.invitation-list')).toContainText('Diterima');
  await expect(
    page.getByRole('button', { name: 'Buat link baru', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Batalkan undangan', exact: true }),
  ).toHaveCount(0);
});

test('INV-003 a failed revocation retains the active share until explicit retry succeeds', async ({
  page,
  scene,
}) => {
  const row = {
    id: id(183),
    nickname: 'Panitia Coba',
    phone: '+6281234567890',
    role: 'facilitator',
    status: 'pending',
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
  };
  scene.handlers.invitation = () => ({
    id: row.id,
    phone: row.phone,
    token: 'd'.repeat(64),
  });
  scene.handlers.list_staff_invitations = () => [row];
  scene.handlers.revoke_staff_invitation = () => {
    row.status = 'revoked';
  };
  await page
    .getByRole('textbox', { name: 'Nama panggilan', exact: true })
    .fill(row.nickname);
  await page
    .getByRole('textbox', { name: 'Nomor HP WhatsApp', exact: true })
    .fill(row.phone);
  await page
    .getByRole('button', { name: 'Buat undangan', exact: true })
    .click();
  await expect(
    page.getByRole('link', { name: 'Buka WhatsApp', exact: true }),
  ).toBeVisible();
  scene.failures.revoke_staff_invitation = 'TEMPORARY_FAILURE';
  await page
    .getByRole('button', { name: 'Batalkan undangan', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText(
    'Undangan belum bisa dibatalkan',
  );
  await expect(
    page.getByRole('link', { name: 'Buka WhatsApp', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.invitation-list')).toContainText(
    'Menunggu diterima',
  );
  await page
    .getByRole('button', { name: 'Batalkan undangan', exact: true })
    .click();
  await expect(page.locator('.invitation-list')).toContainText('Dibatalkan');
  await expect(
    page.getByRole('link', { name: 'Buka WhatsApp', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
