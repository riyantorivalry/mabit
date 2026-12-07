import { describe, it, expect } from 'vitest';
import {
  parseTicket,
  parseParticipantCode,
  createParticipantCode,
  formatParticipantCode,
} from './ticket';
describe('ticket parsing', () => {
  const token = 'a'.repeat(64);
  it('accepts the issued QR payload and manual token', () => {
    expect(parseTicket(`JS-TICKET:${token}`)).toBe(token);
    expect(parseTicket(` ${token} `)).toBe(token);
    expect(parseTicket('A'.repeat(64))).toBe(token);
  });
  it('rejects URLs, malformed tokens and unrelated QR codes', () => {
    for (const value of [
      'https://example.com/' + token,
      'JS-TICKET:' + token + 'a',
      'JS-TICKET:123',
      'hello',
      'ABC1-EFGH',
      'ABCO-EFGH',
      'ABCI-EFGH',
    ])
      expect(parseTicket(value)).toBeNull();
  });
});
describe('short participant codes', () => {
  it('normalizes manual input consistently for check-in and recovery', () => {
    for (const value of ['ABCDEFGH', 'abcd-efgh', ' ABCD EFGH ']) {
      expect(parseParticipantCode(value)).toBe('ABCDEFGH');
      expect(parseTicket(value)).toBe('ABCDEFGH');
    }
    expect(formatParticipantCode('abcdefgh')).toBe('ABCD-EFGH');
    expect(parseTicket('JS-TICKET:ABCD-EFGH')).toBe('ABCDEFGH');
  });
  it('creates eight unambiguous characters without phone verification', () => {
    const code = createParticipantCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(parseParticipantCode(formatParticipantCode(code))).toBe(code);
  });
  it('preserves legacy recovery codes and rejects ticket QR text as recovery input', () => {
    expect(parseParticipantCode('F'.repeat(64))).toBe('f'.repeat(64));
    expect(formatParticipantCode('f'.repeat(64))).toBe('f'.repeat(64));
    expect(parseParticipantCode('JS-TICKET:' + 'f'.repeat(64))).toBeNull();
  });
});
