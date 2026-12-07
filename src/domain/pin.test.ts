import { describe, expect, it } from 'vitest';
import { PIN_LENGTH, createLockRecord, isValidPin, verifyPin } from './pin';

describe('passcode', () => {
  it('accepts exactly four digits', () => {
    expect(PIN_LENGTH).toBe(4);
    expect(isValidPin('0123')).toBe(true);
    for (const bad of ['', '123', '12345', 'abcd', '12 4', '１２３４', '12.4']) expect(isValidPin(bad)).toBe(false);
  });

  it('verifies the right passcode and rejects wrong ones', async () => {
    const record = await createLockRecord('2468');
    expect(await verifyPin('2468', record)).toBe(true);
    expect(await verifyPin('2469', record)).toBe(false);
    expect(await verifyPin('', record)).toBe(false);
    expect(await verifyPin('abcd', record)).toBe(false);
  });

  it('stores a salt and hash but never the passcode', async () => {
    const record = await createLockRecord('1357');
    expect(Object.keys(record).sort()).toEqual(['hash', 'salt']);
    expect(JSON.stringify(record)).not.toContain('1357');
    expect(record.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('salts every record differently', async () => {
    const [a, b] = await Promise.all([createLockRecord('1111'), createLockRecord('1111')]);
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it('refuses to hash an invalid passcode', async () => {
    await expect(createLockRecord('12')).rejects.toThrow();
  });
});
