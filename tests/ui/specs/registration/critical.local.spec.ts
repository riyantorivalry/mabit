import { test, expect } from '../../fixtures/local-event';
import { RegistrationPage } from '../../pages/registration.page';

test('FLOW-001 @P0 register, recover in another browser, and confirm attendance', async ({
  page,
  browser,
  event,
}) => {
  const registration = new RegistrationPage(page);
  const signupUsers = event.authUserIds;
  const contexts = [];
  const trackSignup = async (response: import('@playwright/test').Response) => {
    if (response.url().includes('/auth/v1/signup') && response.ok()) {
      const data = await response.json();
      if (data.user?.id) signupUsers.add(data.user.id);
    }
  };
  page.on('response', trackSignup);
  try {
    await registration.open(event.slug);
    await registration.fill();
    await registration.review();
    await registration.confirm();
    await expect(page).toHaveURL(new RegExp('/e/' + event.slug + '/ticket$'));
    const code = page.locator('.recovery-box code');
    await expect(code).toBeVisible();
    const recoveryCode = (await code.innerText()).trim();
    const downloadPromise = page.waitForEvent('download');
    await page
      .getByRole('button', { name: /Simpan tiket & kode peserta/ })
      .click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      'jejak-sahabat-tiket-pribadi.txt',
    );
    expect(await download.failure()).toBeNull();
    await expect
      .poll(async () => {
        const result = await event.runtime.admin
          .from('participants')
          .select('id,status')
          .eq('event_id', event.id);
        if (result.error) throw result.error;
        return result.data;
      })
      .toMatchObject([{ status: 'registered' }]);
    await page.goto('/e/' + event.slug + '/quiz');
    await expect(
      page.getByRole('heading', { name: 'Check-in dulu, yuk!' }),
    ).toBeVisible();

    const recovered = await browser.newContext();
    contexts.push(recovered);
    const recoveredPage = await recovered.newPage();
    recoveredPage.on('response', trackSignup);
    await recoveredPage.goto('/e/' + event.slug + '/ticket');
    await recoveredPage
      .getByLabel('Kode peserta', { exact: true })
      .fill(recoveryCode);
    await recoveredPage
      .getByRole('button', { name: 'Buka tiket saya', exact: true })
      .click();
    await expect(
      recoveredPage.getByRole('heading', { name: /Sahabat UI/ }),
    ).toBeVisible();
    await page.goto('/e/' + event.slug + '/ticket');
    await expect(
      page.getByRole('heading', { name: 'Buka tiketmu' }),
    ).toBeVisible();

    const staff = await browser.newContext();
    contexts.push(staff);
    const staffPage = await staff.newPage();
    await staffPage.goto('/e/' + event.slug + '/staff');
    await staffPage.getByLabel('Email', { exact: true }).fill(event.email);
    await staffPage
      .getByLabel('Kata sandi', { exact: true })
      .fill(event.password);
    await staffPage.getByRole('button', { name: 'Masuk', exact: true }).click();
    await staffPage
      .getByRole('button', { name: 'Check-in', exact: true })
      .click();
    const freshCode = (
      await recoveredPage.locator('.recovery-box code').innerText()
    ).trim();
    const input = staffPage.getByLabel(/Atau ketik kode peserta/);
    await input.fill(freshCode);
    await staffPage
      .getByRole('button', { name: 'Cek tiket', exact: true })
      .click();
    await expect(
      staffPage.getByRole('heading', { name: 'Peserta UI Otomatis' }),
    ).toBeVisible();
    const before = await event.runtime.admin
      .from('participants')
      .select('status')
      .eq('event_id', event.id)
      .single();
    expect(before.error).toBeNull();
    expect(before.data?.status).toBe('registered');
    await staffPage
      .getByRole('button', { name: 'Tandai sudah hadir', exact: true })
      .click();
    await expect(
      staffPage.getByText('SUDAH TERCATAT HADIR', { exact: true }),
    ).toBeVisible();
    const after = await event.runtime.admin
      .from('participants')
      .select('status,checked_in_at')
      .eq('event_id', event.id)
      .single();
    expect(after.error).toBeNull();
    expect(after.data?.status).toBe('checked_in');
    expect(after.data?.checked_in_at).toBeTruthy();
    await staffPage
      .getByRole('button', { name: 'Cek peserta berikutnya', exact: true })
      .click();
    await input.fill(freshCode);
    await staffPage
      .getByRole('button', { name: 'Cek tiket', exact: true })
      .click();
    await expect(
      staffPage.getByText('SUDAH HADIR SEBELUMNYA', { exact: true }),
    ).toBeVisible();
    await expect(
      staffPage.getByRole('button', { name: 'Tandai sudah hadir' }),
    ).toHaveCount(0);
    await recoveredPage.reload();
    await expect(
      recoveredPage.getByRole('heading', {
        name: 'Selamat datang, Sahabat UI!',
      }),
    ).toBeVisible();
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
