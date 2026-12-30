import { z } from 'zod';
import { decimalField, optionalText, requiredText } from './fields.js';
import { pageNumberField, pageSchema } from './page.js';
import { isPeriodInOrder, periodFields, periodOrderError } from './period.js';
import { validationMessages } from './validation-messages.js';

export const stockTransactionTypeSchema = z.enum([
  'OPENING_BALANCE',
  'STOCK_IN',
  'STOCK_OUT',
  'ADJUSTMENT',
  'REVERSAL',
  'TRANSFER_OUT',
  'TRANSFER_IN',
  'PURCHASE',
  'SALE',
]);
export type StockTransactionType = z.infer<typeof stockTransactionTypeSchema>;

const ZERO = /^0+(\.0+)?$/;

/** Fewer digits than the database column holds, so that adding up entries cannot overflow it. */
export const quantityField = decimalField({
  integerDigits: 12,
  decimals: 3,
  error: validationMessages.quantity,
});
export const quantityAboveZeroField = quantityField.refine((value) => !ZERO.test(value), {
  error: validationMessages.quantityZero,
});

const reasonField = requiredText(300);

/** Chosen by the web app for each entry. Sending an entry again with the same key saves it once. */
export const requestKeyField = z.uuid();

const entryFields = {
  requestKey: requestKeyField,
  productId: z.uuid(),
  locationId: z.uuid({ error: validationMessages.required }),
  reference: optionalText(80),
};

/** Stock that arrives at a location or leaves it. */
export const stockEntrySchema = z.object({
  ...entryFields,
  type: z.enum(['STOCK_IN', 'STOCK_OUT']),
  quantity: quantityAboveZeroField,
  reason: reasonField,
});
export type StockEntry = z.output<typeof stockEntrySchema>;

/** The first quantity of a product at a location, or the quantity found when counting it. */
export const stockCorrectionSchema = z.discriminatedUnion('type', [
  z.object({
    ...entryFields,
    type: z.literal('OPENING_BALANCE'),
    quantity: quantityAboveZeroField,
    reason: optionalText(300),
  }),
  z.object({
    ...entryFields,
    type: z.literal('ADJUSTMENT'),
    /** What was counted, not the difference. */
    quantity: quantityField,
    reason: reasonField,
  }),
]);
export type StockCorrection = z.output<typeof stockCorrectionSchema>;

export const stockReversalSchema = z.object({ requestKey: requestKeyField, reason: reasonField });
export type StockReversal = z.output<typeof stockReversalSchema>;

/** Answers a saved entry. */
export const stockTransactionSchema = z.object({
  id: z.uuid(),
  type: stockTransactionTypeSchema,
});
export type StockTransaction = z.infer<typeof stockTransactionSchema>;

export const stockProductSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  sku: z.string(),
  unit: z.string(),
});

/** A product in use that needs attention at the shown locations. */
export const stockAlertSchema = z.enum([
  /** There is some, but not more than the minimum stock of the product. */
  'LOW',
  'OUT',
]);
export type StockAlert = z.infer<typeof stockAlertSchema>;

export const stockAlertFilterSchema = z.enum(['ANY', ...stockAlertSchema.options]);
export type StockAlertFilter = z.infer<typeof stockAlertFilterSchema>;

/** A product with its quantity at the locations that the user may see. */
export const stockItemSchema = z.object({
  product: stockProductSchema,
  /** For one unit. `null` when the user may not see what products cost. */
  purchasePrice: z.string().nullable(),
  sellingPrice: z.string(),
  /** All shown locations together. */
  quantity: z.string(),
  minimumStock: z.string(),
  alert: stockAlertSchema.nullable(),
  /** On the way from or to these locations. It is not part of `quantity`. */
  inTransit: z.string(),
  /** Lists only locations where this product has had stock. */
  balances: z.array(
    z.object({ locationId: z.uuid(), locationName: z.string(), quantity: z.string() }),
  ),
});
export type StockItem = z.infer<typeof stockItemSchema>;
export const stockPageSchema = pageSchema(stockItemSchema);

/** Filters that lists and reports of products share. */
export const stockSearchFields = {
  /** Part of a name, SKU or barcode. */
  search: z.string().trim().max(100).default(''),
  categoryId: z.uuid().optional(),
  locationId: z.uuid().optional(),
};

export const stockQuerySchema = z.object({
  ...stockSearchFields,
  alert: stockAlertFilterSchema.optional(),
  page: pageNumberField,
});
export type StockQuery = z.output<typeof stockQuerySchema>;

export const stockSummaryQuerySchema = z.object({ locationId: z.uuid().optional() });
export type StockSummaryQuery = z.output<typeof stockSummaryQuerySchema>;

export const stockSummarySchema = z.object({
  /** Products in use. */
  productCount: z.number().int(),
  lowCount: z.number().int(),
  outCount: z.number().int(),
  /** At purchase prices. `null` when the user may not see what products cost. */
  value: z.string().nullable(),
});
export type StockSummary = z.infer<typeof stockSummarySchema>;

export const stockMovementSchema = z.object({
  id: z.uuid(),
  product: stockProductSchema,
  locationName: z.string(),
  /** Below zero for stock that left. */
  quantityChange: z.string(),
  balanceAfter: z.string(),
  postedAt: z.iso.datetime(),
  postedBy: z.string(),
  transaction: z.object({
    id: z.uuid(),
    type: stockTransactionTypeSchema,
    reference: z.string().nullable(),
    reason: z.string().nullable(),
    isReversed: z.boolean(),
    /** What made this entry, or the entry that it reverses. Empty for one that a person entered. */
    document: z.object({ type: z.enum(['TRANSFER', 'PURCHASE', 'SALE']), id: z.uuid() }).nullable(),
  }),
});
export type StockMovement = z.infer<typeof stockMovementSchema>;
export const stockMovementPageSchema = pageSchema(stockMovementSchema);

/** The web app reads these from the address, where the days may be in the wrong order. */
export const stockMovementFieldsSchema = z.object({
  productId: z.uuid().optional(),
  locationId: z.uuid().optional(),
  type: stockTransactionTypeSchema.optional(),
  from: periodFields.from.optional(),
  to: periodFields.to.optional(),
  page: pageNumberField,
});
export const stockMovementQuerySchema = stockMovementFieldsSchema.refine(
  isPeriodInOrder,
  periodOrderError,
);
export type StockMovementQuery = z.output<typeof stockMovementQuerySchema>;

/** Any entry that a person can make, for the form that serves them all. */
export const stockFormSchema = z.discriminatedUnion('type', [
  stockEntrySchema,
  stockCorrectionSchema,
]);
export type StockFormEntry = z.output<typeof stockFormSchema>;
export type StockFormInput = z.input<typeof stockFormSchema>;
