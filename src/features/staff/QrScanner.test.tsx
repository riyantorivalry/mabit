// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QrScanner from './QrScanner';
const { decode, stop } = vi.hoisted(() => ({ decode: vi.fn(), stop: vi.fn() }));
vi.mock('@zxing/browser', () => ({
  BrowserQRCodeReader: class {
    decodeFromConstraints = decode;
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn() },
  });
  decode.mockResolvedValue({ stop });
});
afterEach(cleanup);
it('starts only by user action, emits one valid QR, and releases the scanner', async () => {
  const user = userEvent.setup(),
    onScan = vi.fn();
  const view = render(<QrScanner onScan={onScan} />);
  expect(decode).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Nyalakan kamera' }));
  await waitFor(() => expect(decode).toHaveBeenCalledOnce());
  const callback = decode.mock.calls[0][2];
  await act(async () => {
    callback({ getText: () => `JS-TICKET:${'a'.repeat(64)}` }, null, { stop });
    callback({ getText: () => `JS-TICKET:${'a'.repeat(64)}` }, null, { stop });
  });
  expect(onScan).toHaveBeenCalledExactlyOnceWith('a'.repeat(64));
  expect(stop).toHaveBeenCalled();
  view.unmount();
});
it('releases controls even if camera setup resolves after the scanner closes', async () => {
  let resolve!: (value: { stop: () => void }) => void;
  decode.mockReturnValue(new Promise((r) => (resolve = r)));
  const view = render(<QrScanner onScan={() => {}} />);
  await userEvent.click(
    screen.getByRole('button', { name: 'Nyalakan kamera' }),
  );
  await waitFor(() => expect(decode).toHaveBeenCalledOnce());
  view.unmount();
  await act(async () => resolve({ stop }));
  expect(stop).toHaveBeenCalled();
});
it('reports permission failure and keeps manual input fallback possible', async () => {
  decode.mockRejectedValue(new Error('NotAllowedError'));
  render(<QrScanner onScan={() => {}} />);
  await userEvent.click(
    screen.getByRole('button', { name: 'Nyalakan kamera' }),
  );
  expect((await screen.findByRole('alert')).textContent).toContain(
    'ketik kode peserta',
  );
  expect(screen.getByRole('button', { name: 'Nyalakan kamera' })).toBeTruthy();
});
