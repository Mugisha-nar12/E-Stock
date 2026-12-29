import { hash, verify } from '@node-rs/argon2';

// Argon2id is the library's default algorithm. The costs follow the OWASP password storage guide.
const HASH_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

const unknownUserHash = hash('no account uses this password', HASH_OPTIONS);

export function hashPassword(password: string): Promise<string> {
  return hash(password, HASH_OPTIONS);
}

/**
 * Checks a password. Without an account it does the same amount of work before failing,
 * so that the response time does not reveal which email addresses have accounts.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string | undefined,
): Promise<boolean> {
  const matches = await verify(passwordHash ?? (await unknownUserHash), password);
  return matches && passwordHash !== undefined;
}
