import { z } from 'zod';
import { currentPasswordField, fullNameField, newPasswordField } from './fields.js';

export { PASSWORD_MIN_LENGTH } from './fields.js';

export const updateAccountSchema = z.object({ fullName: fullNameField });
export type UpdateAccount = z.infer<typeof updateAccountSchema>;

export const changePasswordSchema = z.object({
  currentPassword: currentPasswordField,
  newPassword: newPasswordField,
});
export type ChangePassword = z.infer<typeof changePasswordSchema>;
