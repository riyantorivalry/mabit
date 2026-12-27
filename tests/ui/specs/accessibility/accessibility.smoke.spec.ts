import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../../fixtures/scene';
for (const route of ['friends', 'required-quiz', 'memories', 'capsule']) {
  test(
    'A11Y-' + route + ' scans the loaded participant screen',
    async ({ page, scene }, testInfo) => {
      await scene.authenticate();
      await page.goto('/e/ui-smoke/' + route);
      await expect(page.locator('main h1').first()).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      await testInfo.attach('accessibility.json', {
        body: JSON.stringify(result.violations, null, 2),
        contentType: 'application/json',
      });
      expect(result.violations).toEqual([]);
    },
  );
}
test('VIS-001 reduced-motion mobile layout keeps form within viewport', async ({
  page,
  scene,
}, testInfo) => {
  scene.attendee = null;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/e/ui-smoke');
  await page.getByRole('button', { name: 'Daftar mabit', exact: true }).click();
  await expect(page.getByLabel(/Nama lengkap/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await testInfo.attach('registration-layout', {
    body: await page.screenshot({ fullPage: true, animations: 'disabled' }),
    contentType: 'image/png',
  });
});
