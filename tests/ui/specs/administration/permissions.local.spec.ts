import { test, expect } from '../../fixtures/local-event';
import { checked } from '../../../../scripts/local-runtime.mjs';
for (const role of ['facilitator', 'unassigned'] as const) {
  test(
    'AUTH-local-' + role + ' @P0 prevents unauthorized roster access',
    async ({ page, event }) => {
      let account = event.reviewer;
      if (role === 'unassigned') {
        const email = event.slug + '-unassigned@mabit.test';
        const user = checked(
          await event.runtime.admin.auth.admin.createUser({
            email,
            password: event.password,
            email_confirm: true,
          }),
          'Create unassigned local actor',
        ).user;
        event.authUserIds.add(user.id);
        account = { id: user.id, email, password: event.password };
      }
      await page.goto('/e/' + event.slug + '/staff');
      await page.getByLabel('Email', { exact: true }).fill(account.email);
      await page
        .getByLabel('Kata sandi', { exact: true })
        .fill(account.password);
      await page.getByRole('button', { name: 'Masuk', exact: true }).click();
      await expect(
        page.getByRole('heading', {
          name:
            role === 'facilitator'
              ? 'Halaman panitia belum bisa dibuka.'
              : 'Acara tidak tersedia.',
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole('navigation', { name: 'Menu panitia' }),
      ).toHaveCount(0);
      await expect(page.getByRole('table')).toHaveCount(0);
    },
  );
}
