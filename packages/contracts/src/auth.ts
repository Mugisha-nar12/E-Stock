import { z } from 'zod';
import {
  currentPasswordField,
  emailField,
  fullNameField,
  linkTokenField,
  newPasswordField,
} from './fields.js';
import { roleSchema } from './permissions.js';

export const emailOnlySchema = z.object({ email: emailField });
export type EmailOnly = z.infer<typeof emailOnlySchema>;

export const signInSchema = z.object({ email: emailField, password: currentPasswordField });
export type SignIn = z.infer<typeof signInSchema>;

export const linkTokenSchema = z.object({ token: linkTokenField });
export type LinkToken = z.infer<typeof linkTokenSchema>;

/** Name and password, chosen after following a link from an email. */
export const newAccountSchema = z.object({ fullName: fullNameField, password: newPasswordField });
export type NewAccount = z.infer<typeof newAccountSchema>;

export const completeSignUpSchema = newAccountSchema.extend(linkTokenSchema.shape);
export type CompleteSignUp = z.infer<typeof completeSignUpSchema>;

export const newPasswordSchema = z.object({ password: newPasswordField });
export type NewPassword = z.infer<typeof newPasswordSchema>;

export const resetPasswordSchema = newPasswordSchema.extend(linkTokenSchema.shape);
export type ResetPassword = z.infer<typeof resetPasswordSchema>;

export const invitationPreviewSchema = z.object({
  companyName: z.string(),
  email: z.string(),
  role: roleSchema,
  hasAccount: z.boolean(),
});
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;

export const switchCompanySchema = z.object({ companyId: z.uuid() });
export type SwitchCompany = z.infer<typeof switchCompanySchema>;

const companyAccessSchema = z.object({ id: z.uuid(), name: z.string(), role: roleSchema });
export type CompanyAccess = z.infer<typeof companyAccessSchema>;

/** Who is signed in, the company they are working in, and the companies they may switch to. */
export const currentSessionSchema = z.object({
  user: z.object({ id: z.uuid(), fullName: z.string(), email: z.string() }),
  /** Every amount in the company uses its currency, and every time is shown in its time zone. */
  activeCompany: companyAccessSchema
    .extend({ currency: z.string(), timeZone: z.string() })
    .nullable(),
  companies: z.array(companyAccessSchema),
});
export type CurrentSession = z.infer<typeof currentSessionSchema>;
