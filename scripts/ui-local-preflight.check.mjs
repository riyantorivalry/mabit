import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertLocalUiFunctions } from './ui-local-preflight.mjs';

const runtime = {
  url: 'http://127.0.0.1:55421',
  anonKey: 'synthetic-public-key',
};
test('checks both function handlers without authentication or mutation payloads', async () => {
  const calls = [];
  await assertLocalUiFunctions(runtime, async (url, options) => {
    calls.push(url);
    assert.equal(options.headers.authorization, undefined);
    assert.equal(options.headers.apikey, runtime.anonKey);
    assert.equal(options.body, '{}');
    return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 });
  });
  assert.deepEqual(
    calls,
    ['registration', 'check-in'].map(
      (name) => `${runtime.url}/functions/v1/${name}`,
    ),
  );
});
test('explains gateway DNS failure before a browser journey starts', async () => {
  await assert.rejects(
    assertLocalUiFunctions(runtime, async () =>
      Response.json({ message: 'name resolution failed' }, { status: 503 }),
    ),
    /registration.*not ready.*npm run local:start.*HTTP 503.*Edge runtime container/,
  );
});
test('does not mistake an unrelated gateway 401 for a ready function', async () => {
  await assert.rejects(
    assertLocalUiFunctions(runtime, async () =>
      Response.json({ message: 'Invalid JWT' }, { status: 401 }),
    ),
    /not ready.*HTTP 401/,
  );
});
test('reports an unreachable gateway and rejects hosted targets without fetching', async () => {
  await assert.rejects(
    assertLocalUiFunctions(runtime, async () => {
      throw Error('connection refused');
    }),
    /gateway could not be reached/,
  );
  let fetched = false;
  await assert.rejects(
    assertLocalUiFunctions(
      { ...runtime, url: 'https://example.test' },
      async () => {
        fetched = true;
      },
    ),
    /loopback/,
  );
  assert.equal(fetched, false);
});
test('distinguishes a cold-function timeout from an unreachable gateway', async () => {
  await assert.rejects(
    assertLocalUiFunctions(runtime, async () => {
      throw new DOMException('Timeout', 'TimeoutError');
    }),
    /did not respond within 15 seconds/,
  );
});
