import { expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadMemory, MemoryLoadError } from './api';

it.each([0, 408, 429, 503])(
  'identifies transport or temporary HTTP %i failures as retryable',
  async (status) => {
    const client = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Temporary failure' },
        status,
      }),
    } as unknown as SupabaseClient;
    await expect(loadMemory(client, 'event')).rejects.toMatchObject({
      name: 'MemoryLoadError',
      retryable: true,
    });
  },
);

it.each([400, 401, 403, 404])(
  'fails closed for HTTP %i errors',
  async (status) => {
    const client = {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'FORBIDDEN' },
        status,
      }),
    } as unknown as SupabaseClient;
    await expect(loadMemory(client, 'event')).rejects.toMatchObject({
      name: 'MemoryLoadError',
      retryable: false,
    });
  },
);

it('rejects an invalid snapshot without treating it as a transient connection failure', async () => {
  const client = {
    rpc: vi.fn().mockResolvedValue({
      data: { unexpected: true },
      error: null,
      status: 200,
    }),
  } as unknown as SupabaseClient;
  const error = await loadMemory(client, 'event').catch((error) => error);
  expect(error).toBeInstanceOf(Error);
  expect(error).not.toBeInstanceOf(MemoryLoadError);
});
