import { z } from 'zod';
import { emailField } from './fields.js';
import { roleSchema } from './permissions.js';

export const memberStatusSchema = z.enum(['ACTIVE', 'INACTIVE']);

export const memberSchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  email: z.string(),
  role: roleSchema,
  status: memberStatusSchema,
  /** The locations assigned to this person. Owners see all locations, so theirs do not matter. */
  locationIds: z.array(z.uuid()),
});
export type Member = z.infer<typeof memberSchema>;
export const memberListSchema = z.array(memberSchema);

export const updateMemberSchema = z
  .object({
    role: roleSchema,
    status: memberStatusSchema,
    locationIds: z.array(z.uuid()).max(500),
  })
  .partial()
  .refine((change) => Object.values(change).some((value) => value !== undefined));
export type UpdateMember = z.infer<typeof updateMemberSchema>;

export const createInvitationSchema = z.object({ email: emailField, role: roleSchema });
export type CreateInvitation = z.infer<typeof createInvitationSchema>;

export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: roleSchema,
  expiresAt: z.iso.datetime(),
});
export type Invitation = z.infer<typeof invitationSchema>;
export const invitationListSchema = z.array(invitationSchema);

/** The invitation is saved even when its email could not be sent, so that it can be sent again. */
export const sentInvitationSchema = invitationSchema.extend({ emailSent: z.boolean() });
export type SentInvitation = z.infer<typeof sentInvitationSchema>;
