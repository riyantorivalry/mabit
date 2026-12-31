import { randomInt, randomUUID } from 'node:crypto';
import { test, expect } from '../../fixtures/local-event';
import { checked } from '../../../../scripts/local-runtime.mjs';

for (const method of ['email', 'phone'] as const) {
  test(`admin can change their own password using ${method}`, async ({
    page,
    event,
  }) => {
    const identifier =
      method === 'email'
        ? `${event.slug}-password@mabit.test`
        : `+62813${randomInt(10_000_000, 100_000_000)}`;
    const credentials =
      method === 'email' ? { email: identifier } : { phone: identifier };
    const oldPassword = randomUUID();
    const newPassword = randomUUID();
    const { user } = checked(
      await event.runtime.admin.auth.admin.createUser({
        ...credentials,
        password: oldPassword,
        email_confirm: true,
        phone_confirm: true,
      }),
      'Create password test admin',
    );
    event.authUserIds.add(user.id);
    checked(
      await event.runtime.admin.from('event_staff').insert({
        event_id: event.id,
        auth_user_id: user.id,
        role: 'admin',
        active: true,
      }),
      'Assign password test admin',
    );

    await page.goto(`/e/${event.slug}/staff`);
    await page.getByLabel('Masuk pakai').selectOption(method);
    await page
      .getByLabel(method === 'email' ? 'Email' : 'Nomor HP', { exact: true })
      .fill(identifier);
    await page.getByLabel('Kata sandi', { exact: true }).fill(oldPassword);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    const nav = page.getByRole('navigation', { name: 'Menu panitia' });
    await nav.getByRole('button', { name: 'Pengaturan', exact: true }).click();
    await nav.getByRole('button', { name: 'Akun saya', exact: true }).click();
    await page
      .getByRole('button', { name: 'Ubah kata sandi', exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Ubah kata sandi' });
    await dialog
      .getByLabel('Kata sandi saat ini', { exact: true })
      .fill(randomUUID());
    await dialog
      .getByLabel('Kata sandi baru', { exact: true })
      .fill(newPassword);
    await dialog
      .getByLabel('Ulangi kata sandi baru', { exact: true })
      .fill(newPassword);
    await dialog
      .getByRole('button', { name: 'Simpan kata sandi', exact: true })
      .click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Kata sandi saat ini belum cocok.',
    );
    await dialog
      .getByLabel('Kata sandi saat ini', { exact: true })
      .fill(oldPassword);
    await dialog
      .getByRole('button', { name: 'Simpan kata sandi', exact: true })
      .click();
    await expect(
      page.getByText('Kata sandimu sudah diubah.', { exact: true }),
    ).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(nav).toBeVisible();

    const oldLogin = await event.runtime
      .client()
      .auth.signInWithPassword({ ...credentials, password: oldPassword });
    expect(oldLogin.error?.code).toBe('invalid_credentials');
    const newLogin = checked(
      await event.runtime
        .client()
        .auth.signInWithPassword({ ...credentials, password: newPassword }),
      'Login after password change',
    );
    expect(newLogin.user.id).toBe(user.id);
  });
}
