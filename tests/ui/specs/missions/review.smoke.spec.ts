import { test, expect } from '../../fixtures/review-api';
import { loginStaff } from '../../pages/staff.page';

test('REV-001 @P0 fixed approval requires observation and sends the selected submission', async ({
  page,
  reviewApi,
}) => {
  await loginStaff(
    page,
    'ui-smoke',
    { email: 'reviewer@mabit.test', password: 'Synthetic-password-1!' },
    'reviews',
  );
  await page.getByRole('button', { name: /Nilai Sesi 1/ }).click();
  const approve = page.getByRole('button', {
    name: 'Selesaikan misi & tambah 30 Lentera',
    exact: true,
  });
  await approve.click();
  await expect(
    page.getByRole('checkbox', { name: /Saya sudah cek kiriman/ }),
  ).toBeFocused();
  expect(reviewApi.commands).toHaveLength(0);
  await page.getByRole('checkbox', { name: /Saya sudah cek kiriman/ }).check();
  await page.getByLabel(/Catatan petugas/).fill('Hasil telah diperiksa');
  await approve.click();
  await expect(
    page.getByRole('heading', { name: '0 kiriman menunggu', exact: true }),
  ).toBeVisible();
  expect(reviewApi.commands).toHaveLength(1);
  expect(reviewApi.commands[0]).toMatchObject({
    p_action: 'review',
    p_payload: {
      assignmentId: '44444444-4444-4444-8444-444444444444',
      submissionId: '55555555-5555-4555-8555-555555555555',
      decision: 'approve',
      observed: true,
      scores: {},
      note: 'Hasil telah diperiksa',
    },
  });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: '0 kiriman menunggu', exact: true }),
  ).toBeVisible();
  expect(reviewApi.commands).toHaveLength(1);
});

test('REV-002 @P0 rubric bounds block submission and valid fields produce a 32-point approval', async ({
  page,
  reviewApi,
}) => {
  reviewApi.configure(3);
  await loginStaff(
    page,
    'ui-smoke',
    { email: 'reviewer@mabit.test', password: 'Synthetic-password-1!' },
    'reviews',
  );
  await page.getByRole('button', { name: /Nilai Sesi 3/ }).click();
  const action = page.getByLabel(/Kelengkapan tujuh poin/);
  await action.fill('16');
  await page.getByLabel(/Kesesuaian dengan materi ustadz/).fill('12');
  await page.getByLabel(/Kejelasan rangkuman kelompok/).fill('10');
  await page.getByRole('checkbox', { name: /Saya sudah cek kiriman/ }).check();
  await page.getByRole('button', { name: /Selesaikan misi & tambah/ }).click();
  await expect(action).toBeFocused();
  expect(reviewApi.commands).toHaveLength(0);
  await action.fill('10');
  await expect(
    page.getByText('Nilai kiriman ini 32 dari 40 Lentera.', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', {
      name: 'Selesaikan misi & tambah 32 Lentera',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: '0 kiriman menunggu', exact: true }),
  ).toBeVisible();
  expect(reviewApi.commands).toHaveLength(1);
  expect(reviewApi.commands[0].p_payload.scores).toEqual({
    action: 10,
    empathy: 12,
    inclusion: 10,
  });
});

test('REV-003 @P0 rubric approval can explicitly record zero', async ({
  page,
  reviewApi,
}) => {
  reviewApi.configure(3);
  await loginStaff(
    page,
    'ui-smoke',
    { email: 'reviewer@mabit.test', password: 'Synthetic-password-1!' },
    'reviews',
  );
  await page.getByRole('button', { name: /Nilai Sesi 3/ }).click();
  await expect(
    page.getByText(/Menyetujui nilai 0 tidak menambah Lentera/),
  ).toBeVisible();
  await page.getByRole('checkbox', { name: /Saya sudah cek kiriman/ }).check();
  await page
    .getByRole('button', {
      name: 'Selesaikan misi & tambah 0 Lentera',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: '0 kiriman menunggu', exact: true }),
  ).toBeVisible();
  expect(reviewApi.commands).toHaveLength(1);
  expect(reviewApi.commands[0].p_payload.scores).toEqual({
    action: 0,
    empathy: 0,
    inclusion: 0,
  });
});
