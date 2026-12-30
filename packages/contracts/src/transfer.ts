import { z } from 'zod';
import { optionalText, requiredText } from './fields.js';
import { pageNumberField, pageSchema } from './page.js';
import {
  quantityAboveZeroField,
  quantityField,
  requestKeyField,
  stockProductSchema,
} from './stock.js';
import { validationMessages } from './validation-messages.js';

const MAX_PRODUCTS = 50;

export const transferStatusSchema = z.enum([
  /** An Owner or Manager must approve it first. */
  'PENDING_APPROVAL',
  /** Ready to be sent. */
  'APPROVED',
  /** The goods left the source and are not at the destination yet. */
  'IN_TRANSIT',
  'RECEIVED',
  'REJECTED',
  'CANCELLED',
]);
export type TransferStatus = z.infer<typeof transferStatusSchema>;

export const transferActionSchema = z.enum(['APPROVE', 'REJECT', 'SEND', 'RECEIVE', 'CANCEL']);
export type TransferAction = z.infer<typeof transferActionSchema>;

function hasDistinctProducts(items: { productId: string }[]): boolean {
  return new Set(items.map(({ productId }) => productId)).size === items.length;
}

function itemsField<Quantity extends z.ZodType>(quantity: Quantity) {
  return z
    .array(z.object({ productId: z.uuid(), quantity }))
    .min(1, validationMessages.noProducts)
    .max(MAX_PRODUCTS, validationMessages.tooManyProducts)
    .refine(hasDistinctProducts, { error: validationMessages.duplicateProduct });
}

export const newTransferSchema = z
  .object({
    requestKey: requestKeyField,
    fromLocationId: z.uuid({ error: validationMessages.required }),
    toLocationId: z.uuid({ error: validationMessages.required }),
    note: optionalText(300),
    items: itemsField(quantityAboveZeroField),
  })
  .refine(({ fromLocationId, toLocationId }) => fromLocationId !== toLocationId, {
    path: ['toLocationId'],
    error: validationMessages.sameLocation,
  });
export type NewTransfer = z.output<typeof newTransferSchema>;
export type NewTransferInput = z.input<typeof newTransferSchema>;

/** What really left the source. It names every product, with 0 for one that stays behind. */
export const transferDispatchSchema = z.object({ items: itemsField(quantityField) });
export type TransferDispatch = z.output<typeof transferDispatchSchema>;

/** What really arrived. The note is required when something is missing. */
export const transferReceiptSchema = transferDispatchSchema.extend({ note: optionalText(300) });
export type TransferReceipt = z.output<typeof transferReceiptSchema>;
export type TransferReceiptInput = z.input<typeof transferReceiptSchema>;

export const transferReasonSchema = z.object({ reason: requiredText(300) });
export type TransferReason = z.output<typeof transferReasonSchema>;

/** Where stock can be moved from or to. Lists other locations by name only. */
export const transferLocationListSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    /** Whether this person works there. One end of each transfer must be a place where they do. */
    isYours: z.boolean(),
  }),
);
export type TransferLocation = z.infer<typeof transferLocationListSchema>[number];

const placeSchema = z.object({ id: z.uuid(), name: z.string() });

export const transferSchema = z.object({
  id: z.uuid(),
  /** Such as TR-12. Counts up in each company. */
  reference: z.string(),
  status: transferStatusSchema,
  from: placeSchema,
  to: placeSchema,
  productCount: z.number().int(),
  requestedBy: z.string(),
  createdAt: z.iso.datetime(),
});
export type Transfer = z.infer<typeof transferSchema>;
export const transferPageSchema = pageSchema(transferSchema);

export const transferItemSchema = z.object({
  product: stockProductSchema,
  requestedQuantity: z.string(),
  /** Empty until the transfer is sent. */
  sentQuantity: z.string().nullable(),
  /** Empty until the transfer is received. */
  receivedQuantity: z.string().nullable(),
  /** What was sent but never arrived. Empty until the transfer is received. */
  missingQuantity: z.string().nullable(),
});
export type TransferItem = z.infer<typeof transferItemSchema>;

export const transferDetailsSchema = transferSchema.extend({
  note: z.string().nullable(),
  items: z.array(transferItemSchema),
  /** Each status that the transfer reached, with the oldest first. */
  events: z.array(
    z.object({
      id: z.uuid(),
      status: transferStatusSchema,
      note: z.string().nullable(),
      doneBy: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
  /** What this person may do with the transfer now. */
  actions: z.array(transferActionSchema),
});
export type TransferDetails = z.infer<typeof transferDetailsSchema>;

export const transferQuerySchema = z.object({
  status: transferStatusSchema.optional(),
  /** Either end of the transfer. */
  locationId: z.uuid().optional(),
  page: pageNumberField,
});
export type TransferQuery = z.output<typeof transferQuerySchema>;
