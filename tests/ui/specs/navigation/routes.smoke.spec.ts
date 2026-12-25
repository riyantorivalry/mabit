import { test, expect } from '../../fixtures/scene';
for (const status of ['finished', 'archived'] as const) {
  for (const route of ['', 'game', 'quiz', 'required-quiz', 'friends']) {
    test(
      'GATE-' +
        status +
        '-' +
        (route || 'invitation') +
        ' @P0 closes active participant route',
      async ({ page, scene }) => {
        scene.event.status = status;
        await page.goto('/e/ui-smoke/' + route);
        await expect(
          page.getByRole('heading', { name: 'Acara sudah usai' }),
        ).toBeVisible();
        await expect(
          page.getByRole('link', { name: 'Masukkan kode peserta' }),
        ).toBeVisible();
      },
    );
  }
}
for (const route of ['quiz', 'required-quiz', 'friends', 'memories']) {
  test(
    'GATE-attendance-' + route + ' @P0 prevents activity before check-in',
    async ({ page, scene }) => {
      await scene.authenticate();
      scene.attendee!.status = 'registered';
      scene.attendee!.checked_in_at = null;
      await page.goto('/e/ui-smoke/' + route);
      await expect(
        page.getByRole('heading', { name: 'Check-in dulu, yuk!' }),
      ).toBeVisible();
      expect(
        scene.calls.filter((c) =>
          [
            'get_quiz_snapshot',
            'get_memory_snapshot',
            'get_friend_snapshot',
            'get_required_quiz_snapshot',
          ].includes(c.name),
        ),
      ).toHaveLength(0);
    },
  );
}
test('NAV-001 home preserves query and fragment, and unknown route recovers', async ({
  page,
  scene,
}) => {
  void scene;
  await page.goto('/?source=test#perjalanan');
  await expect(page).toHaveURL(/\/e\/ui-smoke\?source=test#perjalanan$/);
  await page.goto('/missing-path');
  await expect(
    page.getByRole('heading', { name: 'Halaman tidak ditemukan' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Kembali ke Jejak Sahabat' }).click();
  await expect(page).toHaveURL(/\/e\/ui-smoke$/);
});
test('REC-001 invalid recovery keeps ownership and displays retryable error', async ({
  page,
  scene,
}) => {
  scene.attendee = null;
  await scene.authenticate();
  await page.goto('/e/ui-smoke/ticket');
  await page.getByLabel('Kode peserta', { exact: true }).fill('ABCD-EFGH');
  await page
    .getByRole('button', { name: 'Buka tiket saya', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Kode ini tidak cocok');
  await expect(page.getByLabel('Kode peserta', { exact: true })).toHaveValue(
    'ABCD-EFGH',
  );
});
for (const token of ['', '#invalid', '#' + 'a'.repeat(64)]) {
  test(
    'INV-' + token.length + ' unavailable invitation fails safely',
    async ({ page, scene }) => {
      void scene;
      await page.goto('/undangan-panitia' + token);
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Terima undangan' }),
      ).toHaveCount(0);
      await expect(
        page.getByRole('link', { name: 'Buka Ruang Panitia' }),
      ).toBeVisible();
    },
  );
}
