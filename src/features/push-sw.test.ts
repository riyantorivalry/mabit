import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { it, expect, vi } from 'vitest';
async function deliver(status: number) {
  const handlers: Record<string, Function> = {},
    show = vi.fn();
  runInNewContext(readFileSync('public/push-sw.js', 'utf8'), {
    self: {
      addEventListener: (name: string, fn: Function) => (handlers[name] = fn),
      registration: { showNotification: show },
    },
    fetch: async () => ({
      status,
      json: async () => ({
        title: 'Kamu masuk 10 besar!',
        body: 'Kabar',
        path: '/e/test/quiz',
      }),
    }),
  });
  let promise: Promise<void> | undefined;
  handlers.push({
    data: {
      json: () => ({
        resolveUrl: 'https://test/functions/v1/push-message',
        id: 'id',
        token: 'token',
      }),
    },
    waitUntil: (p: Promise<void>) => (promise = p),
  });
  await promise;
  return show;
}
it('suppresses notifications when the delivery-time ranking check refuses the message', async () => {
  expect(await deliver(204)).not.toHaveBeenCalled();
  expect(await deliver(500)).not.toHaveBeenCalled();
});
it('shows a notification only after a fresh authorized response', async () => {
  expect(await deliver(200)).toHaveBeenCalledWith(
    'Kamu masuk 10 besar!',
    expect.objectContaining({ data: { path: '/e/test/quiz' } }),
  );
});
