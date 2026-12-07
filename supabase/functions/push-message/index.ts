import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const schema = z.object({ id: z.uuid(), token: z.uuid() }).strict();
Deno.serve(async (req) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  };
  if (req.method === 'OPTIONS')
    return new Response(null, { status: 204, headers });
  if (req.method !== 'POST')
    return new Response(null, { status: 405, headers });
  try {
    const reader = req.body?.getReader();
    if (!reader) return new Response(null, { status: 400, headers });
    let bytes = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const r = await reader.read();
      if (r.done) break;
      bytes += r.value.length;
      if (bytes > 512) {
        await reader.cancel();
        return new Response(null, { status: 413, headers });
      }
      chunks.push(r.value);
    }
    const raw = new Uint8Array(bytes);
    let offset = 0;
    for (const c of chunks) {
      raw.set(c, offset);
      offset += c.length;
    }
    const p = schema.parse(JSON.parse(new TextDecoder().decode(raw)));
    const service = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );
    const { data, error } = await service.rpc('resolve_push', {
      p_delivery: p.id,
      p_token: p.token,
    });
    if (error) throw error;
    return data
      ? new Response(JSON.stringify(data), { headers })
      : new Response(null, { status: 204, headers });
  } catch {
    return new Response(null, { status: 400, headers });
  }
});
