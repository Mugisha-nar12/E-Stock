import { z } from 'zod';
import { emailField, optionalText, recordStatusSchema, requiredText } from './fields.js';
import { pageNumberField, pageSchema } from './page.js';

/** A supplier or a customer. Both are stored apart, but look the same. */
export const contactInputSchema = z.object({
  name: requiredText(160),
  phone: optionalText(40),
  email: z
    .literal('')
    .transform(() => null)
    .or(emailField.nullable()),
  address: optionalText(300),
  status: recordStatusSchema,
});
export type ContactInput = z.output<typeof contactInputSchema>;
export type ContactFormInput = z.input<typeof contactInputSchema>;

export const contactSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  status: recordStatusSchema,
});
export type Contact = z.infer<typeof contactSchema>;
export const contactPageSchema = pageSchema(contactSchema);

export const contactQuerySchema = z.object({
  /** Part of a name, phone number or email address. */
  search: z.string().trim().max(100).default(''),
  status: recordStatusSchema.default('ACTIVE'),
  page: pageNumberField,
});
export type ContactQuery = z.output<typeof contactQuerySchema>;
