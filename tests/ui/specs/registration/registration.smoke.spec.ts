import { test, expect } from '../../fixtures/public-api';
import { RegistrationPage } from '../../pages/registration.page';

test('REG-001 @P0 invitation, review and correction do not submit prematurely', async ({
  page,
  publicApi,
}) => {
  const registration = new RegistrationPage(page);
  await page.goto('/e/ui-smoke');
  await expect(page.getByLabel(/Nama lengkap/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Daftar mabit', exact: true }).click();
  await registration.fill();
  await page.getByLabel(/Lagi kuliah/).check();
  await page.getByLabel(/Jurusan/).fill('Informatika');
  await page.getByLabel(/Nama kampus/).fill('Kampus Uji');
  await registration.review();
  await expect(
    page.getByText('Cek data pendaftaran', { exact: true }),
  ).toBeFocused();
  expect(publicApi.registrationRequests).toHaveLength(0);
  await page.getByRole('button', { name: /Perbaiki data/ }).click();
  await expect(page.getByLabel(/Jurusan/)).toHaveValue('Informatika');
  await expect(page.getByLabel(/Nama lengkap/)).toHaveValue(
    'Peserta UI Otomatis',
  );
});

test('REG-002 @P0 invalid phone prevents review', async ({
  page,
  publicApi,
}) => {
  const registration = new RegistrationPage(page);
  await registration.open('ui-smoke');
  await registration.fill('123');
  await registration.review();
  await expect(page.getByText(/Cek lagi nomor HP-nya/)).toBeVisible();
  expect(publicApi.registrationRequests).toHaveLength(0);
});

test('EVT-001 @P0 finished event blocks activities and offers keepsakes', async ({
  page,
  publicApi,
}) => {
  publicApi.finish();
  await page.goto('/e/ui-smoke/quiz');
  await expect(
    page.getByRole('heading', { name: 'Acara sudah usai' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Buku Kenangan/ }),
  ).toHaveAttribute('href', '/e/ui-smoke/memories');
  await expect(
    page.getByRole('link', { name: 'Masukkan kode peserta' }),
  ).toHaveAttribute('href', '/e/ui-smoke/ticket');
});

test('AUTH-001 @P0 staff dashboard requires login', async ({
  page,
  publicApi,
}) => {
  void publicApi;
  await page.goto('/e/ui-smoke/staff');
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Kata sandi', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Menu panitia' }),
  ).toHaveCount(0);
});
