import { expect, type Page } from '@playwright/test';

export async function loginStaff(
  page: Page,
  slug: string,
  account: { email: string; password: string },
  destination: 'staff' | 'reviews' = 'staff',
) {
  await page.goto('/e/' + slug + '/' + destination);
  await page.getByLabel('Email', { exact: true }).fill(account.email);
  await page.getByLabel('Kata sandi', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  if (destination === 'staff') {
    await expect(
      page.getByRole('navigation', { name: 'Menu panitia' }),
    ).toBeVisible();
  } else {
    await expect(
      page.getByRole('heading', { name: 'Penilaian misi', exact: true }),
    ).toBeVisible();
  }
}
