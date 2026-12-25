import { test, expect } from '../../fixtures/scene';
import { arrangeManagedEvents } from '../../support/event-management';

test.use({ timezoneId: 'America/Los_Angeles' });

test('EVENT-003 editing the current event refreshes the dashboard title and staff header', async ({
  page,
  scene,
}) => {
  arrangeManagedEvents(scene);
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  const row = page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'Mabit UI', exact: true }),
  });
  await row.getByRole('button', { name: 'Ubah jadwal', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Ubah acara', exact: true });
  await expect(
    dialog.getByRole('textbox', { name: /^Alamat link acara/ }),
  ).toHaveAttribute('readonly', '');
  await dialog
    .getByLabel('Nama acara', { exact: true })
    .fill('Mabit UI Diperbarui');
  await dialog
    .getByRole('button', { name: 'Simpan acara', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Mabit UI Diperbarui',
      level: 1,
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator('.staff-header-right')).toContainText(
    'Mabit UI Diperbarui',
  );
  expect(
    scene.calls.find((call) => call.name === 'manage_event')?.body,
  ).toMatchObject({
    p_id: scene.event.id,
    p_version: 7,
    p_payload: { title: 'Mabit UI Diperbarui', slug: 'ui-smoke' },
  });
});

test('EVENT-004 a schedule conflict preserves edits and requires reviewing the new version', async ({
  page,
  scene,
}) => {
  const { current } = arrangeManagedEvents(scene);
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  await page
    .locator('.event-list > li[aria-current="true"]')
    .getByRole('button', { name: 'Ubah jadwal', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Ubah acara', exact: true });
  await dialog
    .getByLabel('Nama acara', { exact: true })
    .fill('Jadwal hasil diskusi');
  current.version++;
  await dialog
    .getByRole('button', { name: 'Simpan acara', exact: true })
    .click();
  await expect(dialog.getByRole('alert')).toContainText('Jadwal sudah berubah');
  await expect(dialog.getByLabel('Nama acara', { exact: true })).toHaveValue(
    'Jadwal hasil diskusi',
  );
  expect(scene.calls.filter((c) => c.name === 'manage_event')).toHaveLength(1);
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await page.reload();
  await page.locator('.event-console > summary').click();
  await page
    .locator('.event-list > li[aria-current="true"]')
    .getByRole('button', { name: 'Ubah jadwal', exact: true })
    .click();
  await dialog
    .getByLabel('Nama acara', { exact: true })
    .fill('Jadwal versi terbaru');
  await dialog
    .getByRole('button', { name: 'Simpan acara', exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    scene.calls
      .filter((c) => c.name === 'manage_event')
      .map((c) => c.body.p_version),
  ).toEqual([7, 8]);
});

test('EVENT-005 deleting another event requires its exact slug and supports cancellation', async ({
  page,
  scene,
}) => {
  const { events } = arrangeManagedEvents(scene);
  const other = { ...events[1] };
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  const row = page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: other.title, exact: true }),
  });
  await row.getByRole('button', { name: 'Hapus acara', exact: true }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Hapus acara permanen?',
    exact: true,
  });
  const remove = dialog.getByRole('button', {
    name: 'Hapus permanen',
    exact: true,
  });
  await expect(remove).toBeDisabled();
  await dialog.getByRole('textbox').fill('wrong-slug');
  await expect(remove).toBeDisabled();
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  expect(scene.calls.filter((c) => c.name === 'delete_event')).toHaveLength(0);
  await row.getByRole('button', { name: 'Hapus acara', exact: true }).click();
  await dialog.getByRole('textbox').fill(other.slug);
  await remove.click();
  await expect(dialog).not.toBeVisible();
  await expect(row).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Mabit UI', level: 1, exact: true }),
  ).toBeVisible();
  expect(
    scene.calls.filter((c) => c.name === 'delete_event').map((c) => c.body),
  ).toEqual([{ p_event: other.id, p_confirm_slug: other.slug }]);
});

test('EVENT-006 archived events display their state and have no schedule-edit action', async ({
  page,
  scene,
}) => {
  const { events } = arrangeManagedEvents(scene);
  events[1].status = 'archived';
  await scene.authenticate('staff');
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  const row = page.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: 'Acara Lain UI', exact: true }),
  });
  await expect(row).toContainText('Diarsipkan');
  await expect(
    row.getByRole('button', { name: 'Ubah jadwal', exact: true }),
  ).toHaveCount(0);
  await expect(row.getByRole('link', { name: /Kelola acara/ })).toHaveAttribute(
    'href',
    '/e/other-ui/staff',
  );
});

test('EVENT-007 denied clipboard access offers the correct registration link for manual copying', async ({
  page,
  scene,
}) => {
  arrangeManagedEvents(scene);
  await scene.authenticate('staff');
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error('Permission denied');
        },
      },
    }),
  );
  await page.goto('/e/ui-smoke/staff');
  await page.locator('.event-console > summary').click();
  await page
    .locator('.event-list > li[aria-current="true"]')
    .getByRole('button', { name: 'Salin link', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Salin link pendaftaran',
    exact: true,
  });
  await expect(
    dialog.getByLabel('Link pendaftaran', { exact: true }),
  ).toHaveValue('http://127.0.0.1:5174/e/ui-smoke');
  await expect(dialog.getByRole('textbox')).toHaveAttribute('readonly', '');
});
