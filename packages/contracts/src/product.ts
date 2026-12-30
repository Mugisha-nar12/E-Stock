import { z } from 'zod';
import {
  codeField,
  decimalField,
  optionalText,
  recordStatusSchema,
  requiredText,
} from './fields.js';
import { pageNumberField, pageSchema } from './page.js';
import { validationMessages } from './validation-messages.js';

export const priceField = decimalField({
  integerDigits: 14,
  decimals: 4,
  error: validationMessages.price,
});

const quantityField = decimalField({
  integerDigits: 15,
  decimals: 3,
  error: validationMessages.quantity,
});

/** The body for creating a product and for replacing its details. */
export const productInputSchema = z.object({
  name: requiredText(160),
  sku: codeField(40),
  barcode: optionalText(60),
  categoryId: z
    .literal('')
    .transform(() => null)
    .or(z.uuid().nullable()),
  description: optionalText(1000),
  unit: requiredText(20),
  purchasePrice: priceField,
  sellingPrice: priceField,
  minimumStock: quantityField,
  status: recordStatusSchema,
});
export type ProductInput = z.output<typeof productInputSchema>;
export type ProductFormInput = z.input<typeof productInputSchema>;

export const productSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  sku: z.string(),
  barcode: z.string().nullable(),
  category: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  description: z.string().nullable(),
  unit: z.string(),
  /** `null` when the user may not see what products cost. */
  purchasePrice: z.string().nullable(),
  sellingPrice: z.string(),
  minimumStock: z.string(),
  status: recordStatusSchema,
});
export type Product = z.infer<typeof productSchema>;
export const productPageSchema = pageSchema(productSchema);

export const productQuerySchema = z.object({
  /** Part of a name, SKU or barcode. */
  search: z.string().trim().max(100).default(''),
  categoryId: z.uuid().optional(),
  status: recordStatusSchema.default('ACTIVE'),
  page: pageNumberField,
});
export type ProductQuery = z.output<typeof productQuerySchema>;
