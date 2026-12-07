import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { parseTicket } from '../../../shared/ticket.ts';

const schema = z.object({
  eventId: z.uuid(),
  ticket: z.string().max(80),
  confirm: z.boolean(),
});
Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') ?? '';
  const allowed = (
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
  const correlationId = crypto.randomUUID();
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });
  const fail = (code: string, status: number) =>
    reply({ code, correlationId }, status);
  if (origin && !allowed.includes(origin)) return fail('FORBIDDEN', 403);
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return fail('METHOD_NOT_ALLOWED', 405);
  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );
    const bearer = req.headers.get('authorization')?.replace(/^Bearer /i, '');
    if (!bearer) return fail('UNAUTHORIZED', 401);
    const {
      data: { user },
      error,
    } = await admin.auth.getUser(bearer);
    if (error || !user || user.is_anonymous) return fail('UNAUTHORIZED', 401);
    const closing = await admin.rpc('finish_due_events');
    if (closing.error) return fail('SERVER_ERROR', 503);
    const { data: allowedRate, error: rateError } = await admin.rpc(
      'consume_registration_limit',
      { p_bucket: `check-in:${user.id}`, p_max: 1000 },
    );
    if (rateError) throw rateError;
    if (!allowedRate) return fail('RATE_LIMITED', 429);
    const reader = req.body?.getReader();
    if (!reader) return fail('VALIDATION_ERROR', 400);
    let text = '';
    const decoder = new TextDecoder();
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 2048) {
        await reader.cancel();
        return fail('VALIDATION_ERROR', 400);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    let body;
    try {
      body = schema.safeParse(JSON.parse(text));
    } catch {
      return fail('VALIDATION_ERROR', 400);
    }
    if (!body.success) return fail('VALIDATION_ERROR', 400);
    const token = parseTicket(body.data.ticket);
    if (!token) return fail('INVALID_TICKET', 400);
    const hash = [
      ...new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
      ),
    ]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const result = await admin.rpc('staff_check_in', {
      p_actor: user.id,
      p_event: body.data.eventId,
      p_ticket_hash: hash,
      p_confirm: body.data.confirm,
    });
    if (result.error) {
      const code = [
        'FORBIDDEN',
        'EVENT_CLOSED',
        'INVALID_TICKET',
        'PARTICIPANT_INACTIVE',
      ].find((c) => result.error!.message.includes(c));
      if (code) return fail(code, code === 'FORBIDDEN' ? 403 : 409);
      throw result.error;
    }
    return reply(result.data);
  } catch {
    console.error(JSON.stringify({ code: 'INTERNAL_ERROR', correlationId }));
    return fail('INTERNAL_ERROR', 500);
  }
});
