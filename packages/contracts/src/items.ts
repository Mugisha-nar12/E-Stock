import { z } from 'zod';
import { validationMessages } from './validation-messages.js';

const MAX_PRODUCTS = 50;

/** The products of a transfer, purchase or sale, each of them once. */
export function itemsField<Item extends z.ZodType<{ productId: string }>>(item: Item) {
  return z
    .array(item)
    .min(1, validationMessages.noProducts)
    .max(MAX_PRODUCTS, validationMessages.tooManyProducts)
    .refine((items) => new Set(items.map(({ productId }) => productId)).size === items.length, {
      error: validationMessages.duplicateProduct,
    });
}
