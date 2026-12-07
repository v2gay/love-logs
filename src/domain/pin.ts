import { randomHex } from './random';
import { sha256Hex } from './sha256';
import type { LockRecord } from './types';

export const PIN_LENGTH = 4;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

function digest(pin: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${pin}`);
}

/** Compares two strings without bailing out at the first difference. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Hashes a passcode with a fresh random salt. Only the salt and hash are kept.
 *
 * This is a screen lock: it keeps a curious person out of the app. It does not
 * encrypt the entries stored on the device.
 */
export async function createLockRecord(pin: string): Promise<LockRecord> {
  if (!isValidPin(pin)) throw new Error(`A passcode is exactly ${PIN_LENGTH} digits.`);
  const salt = randomHex(16);
  return { salt, hash: await digest(pin, salt) };
}

export async function verifyPin(pin: string, record: LockRecord): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  return sameText(await digest(pin, record.salt), record.hash);
}
