import { describe, expect, it } from 'vitest';
import { createRegistrationAdmin } from '../functions/registration/admin.ts';

const serviceKey = 'synthetic-service-key';
const userId = '11111111-1111-4111-8111-111111111111';
const user = {
  id: userId,
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-12-26T00:00:00Z',
};

describe('registration server client', () => {
  it('verifies the caller with Auth and keeps database requests on service credentials', async () => {
    const requests: Request[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      const request = new Request(input, init);
      requests.push(request);
      return Response.json(
        request.url.endsWith('/auth/v1/user')
          ? user
          : { participantId: userId },
      );
    };
    const admin = createRegistrationAdmin(
      'https://example.test/',
      serviceKey,
      fetcher,
    );
    const verified = await admin.auth.getUser('synthetic-participant-token');
    expect(verified.error).toBeNull();
    expect(verified.data.user?.id).toBe(userId);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('GET');
    expect(requests[0].url).toBe('https://example.test/auth/v1/user');
    expect(requests[0].headers.get('authorization')).toBe(
      'Bearer synthetic-participant-token',
    );
    expect(requests[0].headers.get('apikey')).toBe(serviceKey);

    const result = await admin.rpc('register_participant', { p_actor: userId });
    expect(result.error).toBeNull();
    expect(result.data).toEqual({ participantId: userId });
    expect(requests).toHaveLength(2);
    expect(requests[1].url).toBe(
      'https://example.test/rest/v1/rpc/register_participant',
    );
    expect(requests[1].method).toBe('POST');
    expect(requests[1].headers.get('authorization')).toBe(
      `Bearer ${serviceKey}`,
    );
    expect(requests[1].headers.get('apikey')).toBe(serviceKey);
    expect(await requests[1].json()).toEqual({ p_actor: userId });
  });

  it('preserves Auth rejection without accepting the unverified caller', async () => {
    const admin = createRegistrationAdmin(
      'https://example.test',
      serviceKey,
      async () =>
        Response.json(
          { message: 'Invalid JWT', code: 'bad_jwt' },
          { status: 401 },
        ),
    );
    const result = await admin.auth.getUser('invalid-token');
    expect(result.data.user).toBeNull();
    expect(result.error?.status).toBe(401);
  });

  it('preserves database error codes needed for bounded collision retries', async () => {
    const admin = createRegistrationAdmin(
      'https://example.test',
      serviceKey,
      async () =>
        Response.json(
          {
            code: '23505',
            message: 'participant_tokens_recovery_hash_key',
            details: null,
            hint: null,
          },
          { status: 409 },
        ),
    );
    const result = await admin.rpc('register_participant', { p_actor: userId });
    expect(result.data).toBeNull();
    expect(result.error).toMatchObject({
      code: '23505',
      message: 'participant_tokens_recovery_hash_key',
    });
  });

  it('keeps token lookup filtering and missing-record behavior used by ticket recovery', async () => {
    let request: Request | undefined;
    const admin = createRegistrationAdmin(
      'https://example.test',
      serviceKey,
      async (input, init) => {
        request = new Request(input, init);
        return Response.json([]);
      },
    );
    const result = await admin
      .from('participant_tokens')
      .select('participant_id')
      .eq('recovery_hash', 'synthetic-hash')
      .maybeSingle();
    expect(result.error).toBeNull();
    expect(result.data).toBeNull();
    expect(new URL(request!.url).searchParams.get('recovery_hash')).toBe(
      'eq.synthetic-hash',
    );
    expect(request!.headers.get('authorization')).toBe(`Bearer ${serviceKey}`);
  });
});
