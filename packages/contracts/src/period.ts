import { z } from 'zod';
import { validationMessages } from './validation-messages.js';

/** Days on the clock of the company. The period includes both. */
export const periodFields = {
  from: z.iso.date({ error: validationMessages.required }),
  to: z.iso.date({ error: validationMessages.required }),
};

/** Days are written as year, month and day, so that comparing the text compares the days. */
export function isPeriodInOrder({
  from,
  to,
}: {
  from?: string | undefined;
  to?: string | undefined;
}): boolean {
  return !from || !to || from <= to;
}

export const periodOrderError = { error: validationMessages.periodOrder, path: ['to'] };
