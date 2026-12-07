// 32 symbols, excluding 0/1/I/O. Eight uniform random symbols provide 40 bits;
// online access remains rate-limited, hashed, and rotated after recovery/reissue.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createParticipantCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))]
    .map((byte) => CODE_ALPHABET[byte & 31])
    .join('');
}

export function parseParticipantCode(input: string): string | null {
  const raw = input.trim();
  // Keep previously issued recovery codes and ticket tokens working unchanged.
  if (/^[a-f0-9]{64}$/i.test(raw)) return raw.toLowerCase();
  const code = raw.replace(/[\s-]+/g, '').toUpperCase();
  return code.length === 8 &&
    [...code].every((char) => CODE_ALPHABET.includes(char))
    ? code
    : null;
}

export function formatParticipantCode(code: string): string {
  const normalized = parseParticipantCode(code);
  return normalized?.length === 8
    ? `${normalized.slice(0, 4)}-${normalized.slice(4)}`
    : code;
}

export function parseTicket(input: string): string | null {
  return parseParticipantCode(input.trim().replace(/^JS-TICKET:/i, ''));
}
