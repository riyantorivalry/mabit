import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const schema = z
  .object({
    eventId: z.uuid(),
    version: z.number().int().nonnegative(),
    operation: z.enum(['create', 'grant']),
    name: z.string().trim().max(120),
    email: z.email().transform((v) => v.toLowerCase()),
    password: z.string().max(128).optional(),
    role: z.enum(['admin', 'facilitator', 'station_guard', 'display']),
  })
  .superRefine((v, c) => {
    if (
      v.operation === 'create' &&
      (v.name.length < 2 || !v.password || v.password.length < 10)
    )
      c.addIssue({ code: 'custom', message: 'INVALID_ACCOUNT' });
  });
Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '',
    allowed = (
      Deno.env.get('ALLOWED_ORIGINS') ??
      'http://localhost:5173,http://127.0.0.1:5173'
    ).split(',');
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    ...(allowed.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin }
      : {}),
    'Access-Control-Allow-Headers':
      'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const reply = (code: string, status = 400) =>
    new Response(JSON.stringify({ code }), { status, headers });
  if (origin && !allowed.includes(origin)) return reply('FORBIDDEN', 403);
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply('METHOD_NOT_ALLOWED', 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!,
      secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      key = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = createClient(url, secret, {
        auth: { persistSession: false },
      }),
      bearer = req.headers.get('authorization')?.replace(/^Bearer /i, '');
    if (!bearer) return reply('UNAUTHORIZED', 401);
    const {
      data: { user },
      error: authError,
    } = await service.auth.getUser(bearer);
    if (authError || !user || user.is_anonymous) return reply('FORBIDDEN', 403);
    const reader = req.body?.getReader();
    if (!reader) return reply('VALIDATION_ERROR');
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8192) {
        await reader.cancel();
        return reply('VALIDATION_ERROR');
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const parsed = schema.safeParse(
      JSON.parse(new TextDecoder().decode(bytes)),
    );
    if (!parsed.success) return reply('VALIDATION_ERROR');
    const input = parsed.data,
      caller = createClient(url, key, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
    const access = await caller.rpc('get_event_staff', {
      p_event: input.eventId,
    });
    if (access.error) return reply('FORBIDDEN', 403);
    if (access.data.version !== input.version)
      return reply('VERSION_CONFLICT', 409);
    const limit = await service.rpc('consume_registration_limit', {
      p_bucket: `staff-create:${user.id}`,
      p_max: 50,
    });
    if (limit.error || !limit.data) return reply('RATE_LIMITED', 429);
    const existing = await service.rpc('find_staff_auth_user', {
      p_email: input.email,
    });
    if (existing.error) return reply('SERVICE_UNAVAILABLE', 503);
    let target = existing.data as string | null,
      created = false;
    if (input.operation === 'create') {
      if (target) return reply('EMAIL_EXISTS', 409);
      const result = await service.auth.admin.createUser({
        email: input.email,
        password: input.password!,
        email_confirm: true,
        user_metadata: { full_name: input.name },
      });
      if (result.error || !result.data.user)
        return reply(
          result.error?.code === 'email_exists'
            ? 'EMAIL_EXISTS'
            : 'ACCOUNT_CREATE_FAILED',
          409,
        );
      target = result.data.user.id;
      created = true;
    } else if (!target) return reply('ACCOUNT_NOT_FOUND', 404);
    const grant = await caller.rpc('manage_event_staff', {
      p_event: input.eventId,
      p_user: target,
      p_role: input.role,
      p_active: true,
      p_version: input.version,
    });
    if (grant.error) {
      if (created) {
        const links = await service
          .from('event_staff')
          .select('auth_user_id')
          .eq('auth_user_id', target)
          .limit(1);
        if (!links.error && links.data?.length === 0)
          await service.auth.admin.deleteUser(target!);
      }
      return reply(
        grant.error.message.includes('VERSION_CONFLICT')
          ? 'VERSION_CONFLICT'
          : 'FORBIDDEN',
        409,
      );
    }
    return new Response(JSON.stringify({ ok: true, userId: target }), {
      headers,
    });
  } catch {
    return reply('SERVICE_UNAVAILABLE', 503);
  }
});
