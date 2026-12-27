import { test, expect } from '../../fixtures/scene';

for (const [route, rpc] of [
  ['quiz', 'get_quiz_snapshot'],
  ['required-quiz', 'get_required_quiz_snapshot'],
  ['friends', 'get_friend_snapshot'],
] as const) {
  test(`GATE-inactive-${route} blocks an inactive attendee and restores access after reactivation`, async ({
    page,
    scene,
  }) => {
    await scene.authenticate();
    scene.attendee!.status = 'inactive';
    await page.goto('/e/ui-smoke/' + route);
    await expect(
      page.getByRole('heading', { name: 'Check-in dulu, yuk!' }),
    ).toBeVisible();
    expect(scene.calls.filter((c) => c.name === rpc)).toHaveLength(0);
    scene.attendee!.status = 'checked_in';
    await page
      .getByRole('button', { name: 'Sudah check-in? Cek lagi', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Check-in dulu, yuk!' }),
    ).toHaveCount(0);
    await expect
      .poll(() => scene.calls.filter((c) => c.name === rpc).length)
      .toBeGreaterThan(0);
  });
}

test('GATE-inactive-memories retains past-attendance keepsakes but denies a participant who never attended', async ({
  page,
  scene,
}) => {
  await scene.authenticate();
  await page.clock.install();
  scene.attendee!.status = 'inactive';
  await page.goto('/e/ui-smoke/memories');
  await expect(
    page.getByRole('heading', { name: 'Buku Kenangan', exact: true }),
  ).toBeVisible();
  scene.attendee!.checked_in_at = null;
  await page.clock.fastForward(10000);
  await expect(
    page.getByRole('heading', { name: 'Check-in dulu, yuk!' }),
  ).toBeVisible();
  await expect(page.locator('.memory-view')).toHaveCount(0);
});
