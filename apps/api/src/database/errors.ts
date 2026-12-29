import { Prisma } from '../generated/prisma/client.js';

const UNIQUE_CONSTRAINT_FAILED = 'P2002';

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_CONSTRAINT_FAILED
  );
}
