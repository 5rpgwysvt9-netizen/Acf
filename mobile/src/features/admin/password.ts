import * as Crypto from 'expo-crypto';

const U = 'ABCDEFGHJKLMNPQRSTUVWXYZ', L = 'abcdefghijkmnopqrstuvwxyz', D = '23456789', ALL = U + L + D;
const SEQ = /0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv/i;

/** A 16-character password with upper and lower case and a number, never a run of one sign or a plain sequence (the server refuses those). `bytes` gives random bytes. */
export function makePassword(bytes: () => Uint8Array): string {
  let out = '';
  do {
    const a = bytes();
    const chars = [U[a[0] % U.length], L[a[1] % L.length], D[a[2] % D.length]];
    for (let i = 3; i < 16; i++) chars.push(ALL[a[i] % ALL.length]);
    out = chars.join('');
  } while (/(.)\1{3,}/.test(out) || SEQ.test(out));
  return out;
}
export const generatePassword = () => makePassword(() => Crypto.getRandomBytes(16));

/** The rule the server applies: 12 or more signs with upper, lower and a number. Shown as a hint, the server decides. */
export const looksStrong = (p: string) => p.length >= 12 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
