/** Deterministic positive 31-bit notification id from type + local date-time (FNV-1a). */
export function notificationId(type: string, localDateTime: string): number {
  const s = `${type}|${localDateTime}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) & 0x7fffffff || 1;
}

/** Random 6-char share code from A–Z and 2–9 (no 0/1/O/I confusion). */
export const SHARE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function shareCode(
  random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  return Array.from(random(6), (b) => SHARE_ALPHABET[b % SHARE_ALPHABET.length]).join('');
}
