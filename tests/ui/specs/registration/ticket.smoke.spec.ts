import { test, expect, id } from '../../fixtures/scene';

test('brochure opens inline on the Mabit invitation and participant ticket', async ({
  page,
  scene,
}) => {
  const supported = 'mabit-pemuda-mta';
  scene.handlers.get_public_event = ({ p_slug }) => ({
    ...scene.event,
    slug: p_slug,
    server_time: new Date().toISOString(),
  });
  await page.goto('/e/ui-smoke');
  await expect(page.getByRole('heading', { name: /Satu malam/ })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Baca brosur', exact: true }),
  ).toHaveCount(0);
  await page.goto(`/e/${supported}`);

  const open = page.getByRole('button', { name: 'Baca brosur', exact: true });
  await open.click();
  const viewer = page.getByRole('dialog', { name: 'Brosur Mabit' });
  await expect(viewer.getByRole('img')).toHaveCount(19);
  await expect
    .poll(() =>
      viewer
        .getByRole('img')
        .first()
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  const pdf = viewer.getByRole('link', { name: 'Buka PDF asli' });
  await expect(pdf).toHaveAttribute(
    'href',
    '/brochures/mabit-pemuda-mta/brosur-mabit.pdf',
  );
  const response = await page.request.head(
    new URL((await pdf.getAttribute('href'))!, page.url()).href,
  );
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
  await viewer.getByRole('button', { name: 'Perbesar', exact: true }).click();
  await expect(
    viewer.getByRole('button', { name: 'Perkecil', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await viewer.getByRole('button', { name: 'Tutup dialog' }).click();
  await expect(open).toBeFocused();

  await scene.authenticate();
  scene.attendee!.status = 'registered';
  scene.attendee!.checked_in_at = null;
  await page.goto(`/e/${supported}/ticket`);
  await open.click();
  await expect(viewer).toBeVisible();
});

test('REC-004 reissued credentials stay visible after a delayed checked-in refresh', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  let rotated = false,
    held = false;
  let release!: () => void;
  const refresh = new Promise<void>((resolve) => {
    release = resolve;
  });
  scene.handlers.registration = () => {
    rotated = true;
    return {
      participantId: id(3),
      ticketToken: 'd'.repeat(64),
      recoveryCode: 'ABCDEFGH',
    };
  };
  await page.goto('/e/ui-smoke/ticket');
  await page.getByText('Tiket dan kode peserta', { exact: true }).click();
  await page.route('**/rest/v1/participants?**', async (route) => {
    if (rotated && !held && route.request().method() === 'GET') {
      held = true;
      await refresh;
    }
    await route.fallback();
  });
  try {
    await page
      .getByRole('button', { name: 'Buat tiket baru', exact: true })
      .click();
    await expect.poll(() => held).toBe(true);
    await expect(page.locator('.participant-code')).toBeVisible();
    release();
    await expect(
      page.getByRole('heading', {
        name: 'Selamat datang, Sahabat UI!',
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator('.participant-code')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Simpan tiket & kode peserta/ }),
    ).toBeVisible();
  } finally {
    release();
  }
});

test('REC-002 an existing participant reissues a missing ticket and retries a failed rotation', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.attendee!.status = 'registered';
  scene.attendee!.checked_in_at = null;
  scene.handlers.registration = (body) => {
    expect(body).toMatchObject({ operation: 'reissue', participantId: id(3) });
    return {
      participantId: id(3),
      ticketToken: 'a'.repeat(64),
      recoveryCode: 'ABCDEFGH',
    };
  };
  scene.failures.registration = 'RATE_LIMITED';
  await page.goto('/e/ui-smoke/ticket');
  await page
    .getByRole('button', { name: 'Buat tiket baru', exact: true })
    .click();
  await expect(page.getByRole('alert')).toContainText('Terlalu banyak');
  await expect(page.locator('.recovery-box')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Buat tiket baru', exact: true })
    .click();
  await expect(page.locator('.participant-code')).toHaveText('ABCD-EFGH');
  await expect(page.locator('.qr-wrap svg')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const downloadPromise = page.waitForEvent('download');
  await page
    .getByRole('button', { name: /Simpan tiket & kode peserta/ })
    .click();
  expect(await (await downloadPromise).failure()).toBeNull();
  expect(scene.calls.filter((c) => c.name === 'registration')).toHaveLength(2);
});

test('REC-003 a legacy recovery code can be replaced with a short participant code', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  scene.attendee = null;
  const legacy = 'a'.repeat(64);
  scene.handlers.registration = (body) => {
    if (body.operation === 'recover') {
      expect(body.recoveryCode).toBe(legacy);
      scene.attendee = {
        id: id(3),
        nickname: 'Sahabat UI',
        status: 'registered',
        checked_in_at: null,
      };
      return {
        participantId: id(3),
        ticketToken: 'b'.repeat(64),
        recoveryCode: legacy,
      };
    }
    expect(body).toMatchObject({ operation: 'reissue', participantId: id(3) });
    return {
      participantId: id(3),
      ticketToken: 'c'.repeat(64),
      recoveryCode: 'ABCDEFGH',
    };
  };
  await page.goto('/e/ui-smoke/ticket');
  await page.getByLabel('Kode peserta', { exact: true }).fill(legacy);
  await page
    .getByRole('button', { name: 'Buka tiket saya', exact: true })
    .click();
  await expect(page.locator('.participant-code')).toContainText('aaaa');
  await page
    .getByRole('button', {
      name: 'Ganti ke kode yang lebih pendek',
      exact: true,
    })
    .click();
  await expect(page.locator('.participant-code')).toHaveText('ABCD-EFGH');
  await expect(
    page.getByRole('button', {
      name: 'Ganti ke kode yang lebih pendek',
      exact: true,
    }),
  ).toHaveCount(0);
});
