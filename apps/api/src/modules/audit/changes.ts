import type { Prisma } from '../../generated/prisma/client.js';

type Values = Record<string, string | null>;

/** The old and new value of each field that differs, for the audit record. */
export function describeChanges(before: Values, after: Values): Prisma.InputJsonObject {
  const changed = Object.keys(after).filter((field) => before[field] !== after[field]);
  const pick = (values: Values) =>
    Object.fromEntries(changed.map((field) => [field, values[field] ?? null]));
  return { before: pick(before), after: pick(after) };
}
