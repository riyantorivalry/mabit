const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

// Missing credentials exercise the handlers without creating users or records.
export async function assertLocalUiFunctions(runtime, fetcher = fetch) {
  if (!localHosts.has(new URL(runtime.url).hostname))
    throw Error('UI backend checks only support loopback Supabase URLs.');
  for (const name of ['registration', 'check-in']) {
    const message =
      `Local Edge Function "${name}" is not ready. ` +
      'Run npm run local:start in another terminal, wait for "Aplikasi siap", ' +
      'and keep that terminal running before starting browser tests.';
    let response;
    try {
      response = await fetcher(`${runtime.url}/functions/v1/${name}`, {
        method: 'POST',
        headers: {
          apikey: runtime.anonKey,
          'Content-Type': 'application/json',
        },
        body: '{}',
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      throw Error(
        message +
          (error?.name === 'TimeoutError'
            ? ' The function did not respond within 15 seconds.'
            : ' The local gateway could not be reached.'),
      );
    }
    const body = await response.json().catch(() => null);
    if (response.status !== 401 || body?.code !== 'UNAUTHORIZED')
      throw Error(
        message +
          ` Received HTTP ${response.status}.` +
          (body?.message === 'name resolution failed'
            ? ' The gateway cannot resolve the Edge runtime container.'
            : ''),
      );
  }
}
