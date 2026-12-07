import { beforeEach, expect, it, vi } from 'vitest';
import { register } from './api';
import type { RegistrationData } from '../../../shared/registration';
const { invoke, from, rpc, getSession } = vi.hoisted(() => ({
  invoke: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  getSession: vi.fn(),
}));
vi.mock('../../lib/supabase', () => {
  const client = { functions: { invoke }, from, rpc, auth: { getSession } };
  return { supabase: client, requireSession: async () => client };
});
const event = '11111111-1111-4111-8111-111111111111';
const participant = '22222222-2222-4222-8222-222222222222';
const form: RegistrationData = {
  fullName: 'Peserta Uji',
  nickname: 'Uji',
  phone: '+6281234567890',
  origin: 'Depok',
  isStudying: false,
  studyMajor: null,
  institution: null,
  isWorking: false,
  occupation: null,
  privacyAccepted: true,
  photoConsent: false,
};
function mockState(status = 'live', own = false) {
  const eq = vi.fn();
  from.mockImplementation((table: string) => ({
    select: () => ({
      eq: (key: string, value: unknown) => {
        eq(key, value);
        return {
          maybeSingle: async () => ({
            data:
              table === 'events'
                ? { status, registration_open: true, ends_at: null }
                : own
                  ? { id: participant, nickname: 'Uji', status: 'registered' }
                  : null,
            error: null,
          }),
        };
      },
    }),
  }));
  return eq;
}
beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ data: { session: { user: { id: 'user' } } } });
  rpc.mockResolvedValue({ data: null, error: null });
  invoke.mockResolvedValueOnce({
    data: null,
    error: {
      context: { json: async () => ({ code: 'REGISTRATION_UNAVAILABLE' }) },
    },
  });
});
it('returns only the ticket already bound to this user in the selected event', async () => {
  const eq = mockState('live', true);
  invoke.mockResolvedValueOnce({
    data: { participantId: participant, recoveryCode: 'TESTCODE' },
    error: null,
  });
  const result = await register(event, crypto.randomUUID(), form);
  expect(result.participantId).toBe(participant);
  expect(eq).toHaveBeenCalledWith('event_id', event);
  expect(invoke.mock.calls[1][1].body).toEqual({
    operation: 'reissue',
    participantId: participant,
  });
});
it('does not recover another session ticket just because the phone matches', async () => {
  mockState();
  await expect(register(event, crypto.randomUUID(), form)).rejects.toThrow(
    'acara yang sama',
  );
  expect(invoke).toHaveBeenCalledTimes(1);
});
it('explains event closure and does not rotate an old ticket', async () => {
  mockState('finished', true);
  await expect(register(event, crypto.randomUUID(), form)).rejects.toThrow(
    'Acara sudah usai',
  );
  expect(invoke).toHaveBeenCalledTimes(1);
});
