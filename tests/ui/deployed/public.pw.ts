import { test, expect } from '@playwright/test';
test('deployed public invitation and staff login load without creating records', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const slug = process.env.UI_DEPLOYED_SLUG || 'jejak-sahabat';
  const eventResponse = page.waitForResponse((response) =>
    response.url().endsWith('/rest/v1/rpc/get_public_event'),
  );
  const response = await page.goto('/e/' + encodeURIComponent(slug));
  expect(response?.ok()).toBe(true);
  const eventInfo = await eventResponse;
  expect(eventInfo.ok()).toBe(true);
  const event = await eventInfo.json();
  expect(event?.id).toBeTruthy();
  await expect(
    page.getByText(event.title, { exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goto('/e/' + encodeURIComponent(slug) + '/staff');
  await expect(page.getByLabel('Kata sandi', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
