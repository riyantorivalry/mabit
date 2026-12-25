import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { localRuntime, checked } from '../../../scripts/local-runtime.mjs';

export type LocalEvent = {
  reviewer: { id: string; email: string; password: string };
  authUserIds: Set<string>;
  id: string;
  slug: string;
  email: string;
  password: string;
  runtime: ReturnType<typeof localRuntime>;
};
export const test = base.extend<{ event: LocalEvent }>({
  event: async ({}, use) => {
    const runtime = localRuntime(); // Refuses non-loopback Supabase URLs.
    const slug = 'ui-' + randomUUID();
    const email = slug + '@mabit.test';
    const password = randomUUID() + '!Aa1';
    const staff = checked(
      await runtime.admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      }),
      'Create isolated UI staff',
    );
    const authUserIds = new Set<string>();
    let eventId: string | undefined;
    try {
      const event = checked(
        await runtime.admin
          .from('events')
          .insert({
            slug,
            title: 'Mabit UI',
            description: 'Data sintetis UI',
            location: 'Lokal',
            capacity: 10,
            status: 'live',
            registration_open: true,
            starts_at: new Date().toISOString(),
            ends_at: new Date(Date.now() + 86_400_000).toISOString(),
          })
          .select('id')
          .single(),
        'Create isolated UI event',
      );
      eventId = event.id;
      checked(
        await runtime.admin.from('event_staff').insert({
          event_id: event.id,
          auth_user_id: staff.user.id,
          role: 'admin',
          active: true,
        }),
        'Assign isolated UI admin',
      );
      const reviewerEmail = slug + '-reviewer@mabit.test';
      const reviewer = checked(
        await runtime.admin.auth.admin.createUser({
          email: reviewerEmail,
          password,
          email_confirm: true,
        }),
        'Create isolated UI reviewer',
      ).user;
      authUserIds.add(reviewer.id);
      checked(
        await runtime.admin.from('event_staff').insert({
          event_id: event.id,
          auth_user_id: reviewer.id,
          role: 'facilitator',
          active: true,
        }),
        'Assign isolated UI facilitator',
      );
      await use({
        id: event.id,
        slug,
        email,
        password,
        runtime,
        authUserIds,
        reviewer: { id: reviewer.id, email: reviewerEmail, password },
      });
    } finally {
      // Use the application deletion RPC because events have dependent records.
      // A cleanup failure is a test failure and retains staff access for diagnosis.
      if (eventId) {
        const client = runtime.client();
        checked(
          await client.auth.signInWithPassword({ email, password }),
          'Cleanup login',
        );
        checked(
          await client.rpc('delete_event', {
            p_event: eventId,
            p_confirm_slug: slug,
          }),
          'Delete owned UI event',
        );
      }
      for (const id of authUserIds) {
        checked(
          await runtime.admin.auth.admin.deleteUser(id),
          'Delete UI participant auth',
        );
      }
      checked(
        await runtime.admin.auth.admin.deleteUser(staff.user.id),
        'Delete UI staff',
      );
    }
  },
});
export { expect };
