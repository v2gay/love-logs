/** Random lowercase hex. `getRandomValues` works on insecure origins too, unlike `randomUUID`. */
export function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function newId(): string {
  return randomHex(12);
}
