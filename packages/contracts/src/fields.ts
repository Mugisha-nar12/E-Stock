import { z } from 'zod';
import { validationMessages } from './validation-messages.js';

const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 10;
const PASSWORD_MAX_LENGTH = 128;

export function requiredText(maxLength: number) {
  return z
    .string({ error: validationMessages.required })
    .trim()
    .min(1, validationMessages.required)
    .max(maxLength, validationMessages.tooLong);
}

/** Forms send an empty string for a field left blank, which is stored as `null`. */
export function optionalText(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength, validationMessages.tooLong)
    .nullable()
    .transform((value) => (value === '' ? null : value));
}

export const emailField = z
  .string({ error: validationMessages.required })
  .trim()
  .toLowerCase()
  .min(1, validationMessages.required)
  .max(EMAIL_MAX_LENGTH, validationMessages.tooLong)
  .pipe(z.email(validationMessages.email));

export const newPasswordField = z
  .string({ error: validationMessages.required })
  .min(PASSWORD_MIN_LENGTH, validationMessages.passwordTooShort)
  .max(PASSWORD_MAX_LENGTH, validationMessages.passwordTooLong);

/** For signing in. The length rule for new passwords must not reveal why a sign-in failed. */
export const currentPasswordField = z
  .string({ error: validationMessages.required })
  .min(1, validationMessages.required)
  .max(PASSWORD_MAX_LENGTH, validationMessages.passwordTooLong);

export const linkTokenField = z.string().min(1).max(100);

export const recordStatusSchema = z.enum(['ACTIVE', 'INACTIVE']);
export type RecordStatus = z.infer<typeof recordStatusSchema>;

/** A short code such as a SKU. Upper and lower case count as the same, so it is stored in upper case. */
export function codeField(maxLength: number) {
  return requiredText(maxLength)
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9._/-]*$/, validationMessages.code);
}

/**
 * An amount of zero or more, as text. JavaScript numbers would round it.
 * The digits before the point are limited to what the database column can hold.
 */
export function decimalField(options: { integerDigits: number; decimals: number; error: string }) {
  const { integerDigits, decimals, error } = options;
  const pattern = new RegExp(`^\\d{1,${String(integerDigits)}}(\\.\\d{1,${String(decimals)}})?$`);
  return requiredText(integerDigits + decimals + 1).regex(pattern, error);
}

export const fullNameField = requiredText(120);
