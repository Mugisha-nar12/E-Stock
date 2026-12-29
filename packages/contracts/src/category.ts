import { z } from 'zod';
import { optionalText, requiredText } from './fields.js';

export const categoryInputSchema = z.object({
  name: requiredText(80),
  description: optionalText(300),
});
export type CategoryInput = z.output<typeof categoryInputSchema>;
export type CategoryFormInput = z.input<typeof categoryInputSchema>;

export const categorySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  productCount: z.number().int(),
});
export type Category = z.infer<typeof categorySchema>;
export const categoryListSchema = z.array(categorySchema);
