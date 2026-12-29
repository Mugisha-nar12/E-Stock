import { z } from 'zod';

export const PAGE_SIZE = 20;

/** The page to show, read from the address. Pages start at 1. */
export const pageNumberField = z.coerce.number().int().min(1).max(100_000).default(1);

export function pageSchema<Item extends z.ZodType>(item: Item) {
  return z.object({ items: z.array(item), total: z.number().int().min(0) });
}

export interface Page<Item> {
  items: Item[];
  /** How many records match on all pages together. */
  total: number;
}
