import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { registrationRequestSchema } from '../../../shared/registration.ts';
import {
  createParticipantCode,
  parseParticipantCode,
} from '../../../shared/ticket.ts';

const encoder = new TextEncoder();
const hex = (v: ArrayBuffer) =>
  [...new Uint8Array(v)].map((b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (v: string) =>
  hex(await crypto.subtle.digest('SHA-256', encoder.encode(v)));
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
const secretsSchema = z.object({ participantId: z.uuid() });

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
  const fail = (code: string, status: number, fieldErrors?: unknown) =>
    reply({ code, correlationId, fieldErrors }, status);
  if (origin && !allowed.includes(origin)) return fail('FORBIDDEN', 403);
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return fail('METHOD_NOT_ALLOWED', 405);
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(
      url,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );
    const bearer = req.headers.get('authorization')?.replace(/^Bearer /i, '');
    if (!bearer) return fail('UNAUTHORIZED', 401);
    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(bearer);
    if (authError || !user) return fail('UNAUTHORIZED', 401);
    const closing = await admin.rpc('finish_due_events');
    if (closing.error) return fail('SERVER_ERROR', 503);
    const secret = Deno.env.get('REGISTRATION_HMAC_SECRET');
    if (!secret || secret.length < 32) throw new Error('Configuration missing');
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const hmac = async (v: string) =>
      hex(await crypto.subtle.sign('HMAC', key, encoder.encode(v)));
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
    for (const [bucket, max] of [
      [`actor:${user.id}`, 30],
      [`ip:${await hmac(ip)}`, 120],
    ] as const) {
      const { data, error } = await admin.rpc('consume_registration_limit', {
        p_bucket: bucket,
        p_max: max,
      });
      if (error) throw error;
      if (!data) return fail('RATE_LIMITED', 429);
    }
    // Bound the streamed body, including requests without Content-Length.
    const reader = req.body?.getReader();
    let size = 0;
    const chunks: Uint8Array[] = [];
    if (!reader) return fail('VALIDATION_ERROR', 400);
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 16384) {
        await reader.cancel();
        return fail('PAYLOAD_TOO_LARGE', 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
    let body;
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return fail('VALIDATION_ERROR', 400);
    }
    const ticketToken = token();
    let recoveryCode = createParticipantCode();
    // A collision rolls back the SQL transaction. Retry with a fresh code only
    // for this unique constraint, never for phone claims or identity conflicts.
    const tokenRpc = async (name: string, params: Record<string, unknown>) => {
      for (let attempt = 0; ; attempt++) {
        const result = await admin.rpc(name, {
          ...params,
          p_ticket_hash: await hash(ticketToken),
          p_recovery_hash: await hash(recoveryCode),
        });
        if (
          attempt >= 3 ||
          result.error?.code !== '23505' ||
          !result.error.message.includes('participant_tokens_recovery_hash_key')
        )
          return result;
        recoveryCode = createParticipantCode();
      }
    };
    let result;
    if (body.operation === 'register') {
      const parsed = registrationRequestSchema.safeParse(body);
      if (!parsed.success)
        return fail('VALIDATION_ERROR', 400, parsed.error.flatten());
      const { eventId, requestId, form } = parsed.data;
      const payloadHash = await hmac(JSON.stringify({ eventId, form }));
      result = await tokenRpc('register_participant', {
        p_actor: user.id,
        p_request: requestId,
        p_payload_hash: payloadHash,
        p_phone_hash: await hmac(form.phone),
        p_event: eventId,
        p_form: form,
      });
      if (!result.error && result.data.replayed)
        return reply({ ...result.data, tokensRequireReissue: true });
    } else if (body.operation === 'reissue') {
      const parsed = secretsSchema.safeParse(body);
      if (!parsed.success) return fail('VALIDATION_ERROR', 400);
      result = await tokenRpc('rotate_participant_tokens', {
        p_actor: user.id,
        p_participant: parsed.data.participantId,
      });
    } else if (body.operation === 'recover') {
      if (!z.uuid().safeParse(body.eventId).success) return fail('VALIDATION_ERROR', 400);
      const normalizedCode =
        typeof body.recoveryCode === 'string'
          ? parseParticipantCode(body.recoveryCode)
          : null;
      if (!normalizedCode) return fail('RECOVERY_FAILED', 400);
      const oldHash = await hash(normalizedCode);
      const { data, error } = await admin
        .from('participant_tokens')
        .select('participant_id')
        .eq('recovery_hash', oldHash)
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail('RECOVERY_FAILED', 400);
      const owner = await admin.from('participants').select('id').eq('id',data.participant_id).eq('event_id',body.eventId).maybeSingle();
      if (owner.error) throw owner.error;
      if (!owner.data) return fail('RECOVERY_FAILED',400);
      result = await tokenRpc('recover_event_ticket', {
        p_actor: user.id,
        p_event: body.eventId,
        p_participant: data.participant_id,
        p_old_recovery_hash: oldHash,
      });
    } else return fail('VALIDATION_ERROR', 400);
    if (result.error) {
      const known = [
        'CAPACITY_FULL',
        'REGISTRATION_UNAVAILABLE',
        'IDEMPOTENCY_CONFLICT',
        'FORBIDDEN',
      ];
      const code = known.find((c) => result.error!.message.includes(c));
      if (body.operation === 'recover') return fail('RECOVERY_FAILED', 400);
      if (code) return fail(code, 409);
      throw result.error;
    }
    return reply({ ...result.data, ticketToken, recoveryCode });
  } catch {
    // Deliberately omit payloads, tokens, phone numbers and provider error details.
    console.error(JSON.stringify({ correlationId, code: 'INTERNAL_ERROR' }));
    return fail('INTERNAL_ERROR', 500);
  }
});
