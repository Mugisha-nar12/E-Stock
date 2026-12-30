/**
 * Schemas report problems with these keys, not with sentences.
 * The web app turns each key into text in the user's language.
 */
export const validationMessages = {
  required: 'validation.required',
  tooLong: 'validation.tooLong',
  email: 'validation.email',
  passwordTooShort: 'validation.passwordTooShort',
  passwordTooLong: 'validation.passwordTooLong',
  currency: 'validation.currency',
  timeZone: 'validation.timeZone',
  role: 'validation.role',
  code: 'validation.code',
  price: 'validation.price',
  quantity: 'validation.quantity',
  quantityZero: 'validation.quantityZero',
} as const;
