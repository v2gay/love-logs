import { describe, expect, it } from 'vitest';
import { sha256Bytes, sha256Hex, toHex } from './sha256';

// Known answers from FIPS 180-4 / NIST test vectors.
const VECTORS: Array<[string, string]> = [
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  [
    'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  ],
];

describe('sha256', () => {
  it.each(VECTORS)('portable implementation hashes %j correctly', (input, expected) => {
    expect(toHex(sha256Bytes(new TextEncoder().encode(input)))).toBe(expected);
  });

  it('portable implementation handles messages that cross a block boundary', async () => {
    // 55, 56 and 64 bytes are the padding edge cases (length field spills into a new block).
    for (const length of [55, 56, 63, 64, 65, 119, 120]) {
      const bytes = new TextEncoder().encode('a'.repeat(length));
      const platform = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      expect(toHex(sha256Bytes(bytes)), `length ${length}`).toBe(toHex(platform));
    }
  });

  it('portable implementation agrees with the platform on multi-byte text', async () => {
    const input = '爱的记录 — 💜';
    const platform = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));
    expect(toHex(sha256Bytes(new TextEncoder().encode(input)))).toBe(toHex(platform));
  });

  it('sha256Hex matches the vectors', async () => {
    for (const [input, expected] of VECTORS) expect(await sha256Hex(input)).toBe(expected);
  });
});
