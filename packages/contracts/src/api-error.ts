import { z } from 'zod';

export const apiErrorCodeSchema = z.enum([
  'BAD_REQUEST',
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'TOO_MANY_REQUESTS',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
  // Specific business problems. The web app has its own text for each code.
  'ORIGIN_NOT_ALLOWED',
  'INVALID_CREDENTIALS',
  'WRONG_PASSWORD',
  'LINK_INVALID',
  'ACCOUNT_EXISTS',
  'INVITATION_EMAIL_MISMATCH',
  'INVITATION_OPEN',
  'ALREADY_MEMBER',
  'NO_ACTIVE_COMPANY',
  'LAST_OWNER',
  'LOCATION_CODE_TAKEN',
  'CATEGORY_NAME_TAKEN',
  'CATEGORY_IN_USE',
  'SKU_TAKEN',
  'BARCODE_TAKEN',
]);

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const apiErrorDetailSchema = z.object({
  /** Dotted path of the invalid field, for example `lines.0.quantity`. */
  path: z.string(),
  message: z.string(),
});

export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;

/** The body of every failed API response. */
export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: apiErrorCodeSchema,
    message: z.string(),
    details: z.array(apiErrorDetailSchema).optional(),
    requestId: z.string(),
  }),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
