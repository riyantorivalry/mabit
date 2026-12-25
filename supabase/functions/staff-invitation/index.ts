import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import {
  invitationRoles,
  normalizeStaffPhone,
} from '../../../shared/staff-invitation.ts';

const token = z.string().regex(/^[a-f0-9]{64}$/);
const requestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('issue'),
    eventId: z.uuid(),
    nickname: z.string().trim().min(2).max(40),
    phone: z.string().max(40),
    role: z.enum(invitationRoles),
  }),
  z.object({ action: z.literal('preview'), token }),
  z.object({
    action: z.literal('accept'),
    token,
    password: z.string().min(1).max(128),
  }),
]);
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
const hash = async (value: string) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
    ),
  );
const auth = { persistSession: false, autoRefreshToken: false };

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = (
    Deno.env.get('ALLOWED_ORIGINS') ??
    'http://localhost:5173,http://127.0.0.1:5173'
  ).split(',');
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    Vary: 'Origin',
    ...(allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin }
      : {}),
    'Access-Control-Allow-Headers':
      'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const json = (data: object, status = 200) =>
    Response.json(data, { status, headers });
  const fail = (code: string, status = 400) => json({ code }, status);
  if (origin && !allowed.includes(origin)) return fail('FORBIDDEN', 403);
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return fail('METHOD_NOT_ALLOWED', 405);

  try {
    const reader = req.body?.getReader();
    if (!reader) return fail('VALIDATION_ERROR');
    const decoder = new TextDecoder();
    let size = 0;
    let text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 4096) {
        await reader.cancel();
        return fail('VALIDATION_ERROR');
      }
      text += decoder.decode(value, { stream: true });
    }
    let payload: unknown;
    try {
      payload = JSON.parse(text + decoder.decode());
    } catch {
      return fail('VALIDATION_ERROR');
    }
    const parsed = requestSchema.safeParse(payload);
    if (!parsed.success) return fail('VALIDATION_ERROR');
    const input = parsed.data;
    const url = Deno.env.get('SUPABASE_URL')!;
    const key = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = createClient(
      url,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth },
    );

    if (input.action === 'issue') {
      const bearer = req.headers
        .get('authorization')
        ?.match(/^Bearer (\S+)$/i)?.[1];
      if (!bearer) return fail('STAFF_SESSION_REQUIRED', 401);
      const {
        data: { user },
      } = await service.auth.getUser(bearer);
      if (!user || user.is_anonymous)
        return fail('STAFF_SESSION_REQUIRED', 401);
      const phone = normalizeStaffPhone(input.phone);
      if (!phone) return fail('INVALID_PHONE');
      const limit = await service.rpc('consume_registration_limit', {
        p_bucket: `staff-invitation-issue:${user.id}`,
        p_max: 50,
      });
      if (limit.error || !limit.data) return fail('RATE_LIMITED', 429);
      const secret = hex(crypto.getRandomValues(new Uint8Array(32)));
      const result = await service.rpc('issue_staff_invitation', {
        p_issuer: user.id,
        p_event: input.eventId,
        p_nickname: input.nickname,
        p_phone: phone,
        p_role: input.role,
        p_hash: await hash(secret),
      });
      if (result.error) {
        if (result.error.message === 'FORBIDDEN') return fail('FORBIDDEN', 403);
        if (result.error.message === 'EVENT_UNAVAILABLE')
          return fail('EVENT_UNAVAILABLE', 409);
        return fail('SERVICE_UNAVAILABLE', 503);
      }
      return json({ id: result.data, token: secret, phone });
    }

    const fingerprint = await hash(input.token);
    const ip =
      req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local';
    const limit = await service.rpc('consume_registration_limit', {
      p_bucket: `staff-invitation-ip:${await hash(ip)}`,
      p_max: 120,
    });
    if (limit.error || !limit.data) return fail('RATE_LIMITED', 429);
    const invitation = await service.rpc('read_staff_invitation', {
      p_hash: fingerprint,
    });
    if (invitation.error) return fail('SERVICE_UNAVAILABLE', 503);
    if (!invitation.data) return fail('INVITATION_UNAVAILABLE', 410);
    const { phone, nickname, role, title, slug, existing, expiresAt } =
      invitation.data;
    if (input.action === 'preview')
      return json({
        nickname,
        role,
        title,
        slug,
        existing,
        expiresAt,
        phoneHint: `•••• ${phone.slice(-4)}`,
      });

    const attempts = await service.rpc('consume_registration_limit', {
      p_bucket: `staff-invitation-accept:${fingerprint}`,
      p_max: 12,
    });
    if (attempts.error || !attempts.data) return fail('RATE_LIMITED', 429);
    let userId: string;
    if (existing) {
      const login = await createClient(url, key, {
        auth,
      }).auth.signInWithPassword({ phone, password: input.password });
      if (login.error || !login.data.user) return fail('INVALID_PASSWORD', 401);
      userId = login.data.user.id;
    } else {
      if (
        input.password.length < 10 ||
        new TextEncoder().encode(input.password).length > 72
      )
        return fail('PASSWORD_LENGTH');
      const created = await service.auth.admin.createUser({
        phone,
        password: input.password,
        phone_confirm: true,
        user_metadata: { full_name: nickname },
      });
      if (created.error || !created.data.user) {
        if (
          created.error?.code === 'phone_exists' ||
          created.error?.code === 'user_already_exists'
        )
          return fail('ACCOUNT_EXISTS', 409);
        if (created.error?.code === 'weak_password')
          return fail('WEAK_PASSWORD');
        return fail('SERVICE_UNAVAILABLE', 503);
      }
      userId = created.data.user.id;
    }

    // A retry can authenticate an account created just before a connection failure.
    // The database alone decides whether the invitation may grant a role.
    const accepted = await service.rpc('accept_staff_invitation', {
      p_hash: fingerprint,
      p_user: userId,
    });
    if (accepted.error) {
      if (accepted.error.message !== 'INVITATION_UNAVAILABLE')
        return fail('SERVICE_UNAVAILABLE', 503);
      // A new account may have been created just as the admin revoked the link.
      // An account already granted a role is protected by the event_staff FK.
      if (!existing) await service.auth.admin.deleteUser(userId);
      return fail('INVITATION_UNAVAILABLE', 410);
    }
    return json({ phone, role, slug });
  } catch {
    return fail('SERVICE_UNAVAILABLE', 503);
  }
});
