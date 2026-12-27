import { randomUUID } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import type { LocalEvent } from '../fixtures/local-event';
import { checked } from '../../../scripts/local-runtime.mjs';

// Arrange registration/check-in through the public application operations.
// Team assignment, operator selection and game mutations remain browser actions.
export async function prepareAttendee(
  event: LocalEvent,
  profile: { fullName?: string; nickname?: string; phone?: string } = {},
) {
  const client = event.runtime.client();
  const session = checked(
    await client.auth.signInAnonymously(),
    'Create UI attendee session',
  );
  event.authUserIds.add(session.user!.id);
  const receipt = checked(
    await client.functions.invoke('registration', {
      body: {
        operation: 'register',
        eventId: event.id,
        requestId: randomUUID(),
        privacyNoticeVersion: '2026-11-14',
        form: {
          fullName: profile.fullName ?? 'Peserta Misi UI',
          nickname: profile.nickname ?? 'Pengirim UI',
          phone: profile.phone ?? '+6281234567890',
          origin: 'Data sintetis',
          branch: 'Cabang Depok',
          isStudying: false,
          isWorking: false,
          privacyAccepted: true,
          photoConsent: false,
        },
      },
    }),
    'Register UI attendee',
  );
  const staff = event.runtime.client();
  checked(
    await staff.auth.signInWithPassword({
      email: event.email,
      password: event.password,
    }),
    'Arrange staff login',
  );
  checked(
    await staff.functions.invoke('check-in', {
      body: {
        eventId: event.id,
        ticket: receipt.recoveryCode,
        confirm: true,
      },
    }),
    'Arrange attendee check-in',
  );
  return receipt as { participantId: string; recoveryCode: string };
}

export async function recoverAttendee(
  page: Page,
  event: LocalEvent,
  code: string,
  nickname = 'Pengirim UI',
) {
  // Recovering creates another owned anonymous auth user, tracked for teardown.
  page.on('response', async (response) => {
    if (response.url().includes('/auth/v1/signup') && response.ok()) {
      const data = await response.json();
      if (data.user?.id) event.authUserIds.add(data.user.id);
    }
  });
  await page.goto('/e/' + event.slug + '/ticket');
  await page.getByLabel('Kode peserta', { exact: true }).fill(code);
  await page
    .getByRole('button', { name: 'Buka tiket saya', exact: true })
    .click();
  await expect(
    page.getByRole('heading', {
      name: `Selamat datang, ${nickname}!`,
      exact: true,
    }),
  ).toBeVisible();
}
