import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** A random value for a cookie or an email link. Only its hash is stored in the database. */
export function createToken(): { token: string; tokenHash: string } {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  return { token, tokenHash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
