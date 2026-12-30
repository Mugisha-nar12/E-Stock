import { z } from 'zod';
import { pageNumberField, pageSchema } from './page.js';

/** Everything that the audit log records. */
export const activityActionSchema = z.enum([
  'user.signed_up',
  'user.password_reset',
  'user.password_changed',
  'company.created',
  'company.updated',
  'invitation.sent',
  'invitation.resent',
  'invitation.revoked',
  'member.joined',
  'member.updated',
  'location.created',
  'location.updated',
  'category.created',
  'category.updated',
  'category.deleted',
  'product.created',
  'product.updated',
  'stock.recorded',
  'stock.corrected',
  'stock.reversed',
  'transfer.requested',
  'transfer.approved',
  'transfer.rejected',
  'transfer.sent',
  'transfer.received',
  'transfer.cancelled',
  'supplier.created',
  'supplier.updated',
  'customer.created',
  'customer.updated',
  'purchase.confirmed',
  'purchase.cancelled',
  'sale.confirmed',
  'sale.cancelled',
]);
export type ActivityAction = z.infer<typeof activityActionSchema>;

/** One action in the company, such as a changed product. */
export const activitySchema = z.object({
  id: z.uuid(),
  action: activityActionSchema,
  actorName: z.string(),
  /** The name of what was changed. Empty when the record no longer exists. */
  subject: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type Activity = z.infer<typeof activitySchema>;
export const activityPageSchema = pageSchema(activitySchema);

export const activityQuerySchema = z.object({ page: pageNumberField });
export type ActivityQuery = z.output<typeof activityQuerySchema>;
