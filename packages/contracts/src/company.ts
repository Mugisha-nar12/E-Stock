import { z } from 'zod';
import { emailField, optionalText, requiredText } from './fields.js';
import { validationMessages } from './validation-messages.js';

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** The body for creating a company and for replacing its profile. */
export const companyProfileSchema = z.object({
  name: requiredText(160),
  registrationNumber: optionalText(60),
  email: z
    .literal('')
    .transform(() => null)
    .or(z.null())
    .or(emailField),
  phone: optionalText(40),
  address: optionalText(300),
  currency: z
    .string({ error: validationMessages.required })
    .min(1, validationMessages.required)
    .refine(
      (value) => Intl.supportedValuesOf('currency').includes(value),
      validationMessages.currency,
    ),
  timeZone: z
    .string({ error: validationMessages.required })
    .min(1, validationMessages.required)
    .max(64, validationMessages.tooLong)
    .refine(isTimeZone, validationMessages.timeZone),
});

export type CompanyProfileInput = z.input<typeof companyProfileSchema>;
export type CompanyProfile = z.output<typeof companyProfileSchema>;

export const companySettingsSchema = z.object({
  /** Whether an Owner or Manager must approve the transfers that Employees request. */
  transfersNeedApproval: z.boolean(),
});
export type CompanySettings = z.infer<typeof companySettingsSchema>;

export const companySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  registrationNumber: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  currency: z.string(),
  timeZone: z.string(),
  transfersNeedApproval: z.boolean(),
});

export type Company = z.infer<typeof companySchema>;
