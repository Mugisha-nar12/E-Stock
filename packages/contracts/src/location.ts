import { z } from 'zod';
import { codeField, optionalText, recordStatusSchema, requiredText } from './fields.js';

export const locationTypeSchema = z.enum(['WAREHOUSE', 'SHOP', 'OTHER']);

/** The body for creating a location and for replacing its details. */
export const locationInputSchema = z.object({
  name: requiredText(120),
  code: codeField(20),
  type: locationTypeSchema,
  address: optionalText(300),
  /** The person to contact about this location. It does not give them access. */
  managerMembershipId: z
    .literal('')
    .transform(() => null)
    .or(z.uuid().nullable()),
  status: recordStatusSchema,
});
export type LocationInput = z.output<typeof locationInputSchema>;
export type LocationFormInput = z.input<typeof locationInputSchema>;

export const locationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  code: z.string(),
  type: locationTypeSchema,
  address: z.string().nullable(),
  manager: z.object({ membershipId: z.uuid(), fullName: z.string() }).nullable(),
  status: recordStatusSchema,
});
export type Location = z.infer<typeof locationSchema>;
export const locationListSchema = z.array(locationSchema);
