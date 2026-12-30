import { z } from 'zod';
import { optionalText, requiredText } from './fields.js';
import { itemsField } from './items.js';
import { pageNumberField, pageSchema } from './page.js';
import { priceField } from './product.js';
import { quantityAboveZeroField, requestKeyField, stockProductSchema } from './stock.js';
import { validationMessages } from './validation-messages.js';

/** A trade is a purchase or a sale. Both have the same shape, and each has its own table. */
export const tradeStatusSchema = z.enum([
  /** Saved, and its products are added to the stock or taken from it. */
  'CONFIRMED',
  /** Undone in full by a reversal in the stock. */
  'CANCELLED',
]);
export type TradeStatus = z.infer<typeof tradeStatusSchema>;

export const newTradeSchema = z.object({
  requestKey: requestKeyField,
  /** Where the goods arrive or leave. */
  locationId: z.uuid({ error: validationMessages.required }),
  /** The supplier of a purchase, or the customer of a sale. */
  contactId: z.uuid().nullable(),
  /** The day on the invoice or receipt. */
  date: z.iso.date({ error: validationMessages.required }),
  /** The number on the paper invoice or receipt. */
  invoiceNumber: optionalText(80),
  note: optionalText(300),
  items: itemsField(
    z.object({
      productId: z.uuid(),
      quantity: quantityAboveZeroField,
      /** For one unit: what it costs in a purchase, or what the customer pays in a sale. */
      unitPrice: priceField,
    }),
  ),
});
export type NewTrade = z.output<typeof newTradeSchema>;
export type NewTradeInput = z.input<typeof newTradeSchema>;

export const tradeCancellationSchema = z.object({ reason: requiredText(300) });
export type TradeCancellation = z.output<typeof tradeCancellationSchema>;

const namedSchema = z.object({ id: z.uuid(), name: z.string() });

export const tradeSchema = z.object({
  id: z.uuid(),
  /** Such as PU-12 or SA-12. Counts up in each company. */
  reference: z.string(),
  status: tradeStatusSchema,
  location: namedSchema,
  contact: namedSchema.nullable(),
  date: z.iso.date(),
  invoiceNumber: z.string().nullable(),
  productCount: z.number().int(),
  total: z.string(),
  createdBy: z.string(),
  createdAt: z.iso.datetime(),
});
export type Trade = z.infer<typeof tradeSchema>;
export const tradePageSchema = pageSchema(tradeSchema);

export const tradeItemSchema = z.object({
  product: stockProductSchema,
  quantity: z.string(),
  unitPrice: z.string(),
  lineTotal: z.string(),
});
export type TradeItem = z.infer<typeof tradeItemSchema>;

export const tradeDetailsSchema = tradeSchema.extend({
  note: z.string().nullable(),
  items: z.array(tradeItemSchema),
  cancellation: z
    .object({ reason: z.string(), cancelledBy: z.string(), cancelledAt: z.iso.datetime() })
    .nullable(),
  /** Whether this person may cancel it now. */
  canCancel: z.boolean(),
});
export type TradeDetails = z.infer<typeof tradeDetailsSchema>;

export const tradeQuerySchema = z.object({
  status: tradeStatusSchema.optional(),
  locationId: z.uuid().optional(),
  page: pageNumberField,
});
export type TradeQuery = z.output<typeof tradeQuerySchema>;
