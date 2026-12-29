import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

const UNIQUE_CONSTRAINT_FAILED = 'P2002';
const FOREIGN_KEY_FAILED = 'P2003';

const constraintSchema = z.object({
  driverAdapterError: z.object({
    cause: z.object({ constraint: z.object({ index: z.string() }) }),
  }),
});

function isKnownError(error: unknown, code: string): error is Prisma.PrismaClientKnownRequestError {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** Pass the name of a constraint when a table has several that could fail. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (!isKnownError(error, UNIQUE_CONSTRAINT_FAILED)) {
    return false;
  }
  const { data } = constraintSchema.safeParse(error.meta);
  return !constraint || data?.driverAdapterError.cause.constraint.index === constraint;
}

/** A linked record is missing, or a record is still used by others. */
export function isForeignKeyViolation(error: unknown): boolean {
  return isKnownError(error, FOREIGN_KEY_FAILED);
}

/** Makes `%`, `_` and `\` in a search match themselves. */
export function escapeSearch(text: string): string {
  return text.replace(/[\\%_]/g, String.raw`\$&`);
}
