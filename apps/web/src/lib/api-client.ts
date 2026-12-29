import { apiErrorResponseSchema, type ApiErrorCode, type ApiErrorDetail } from '@e-stock/contracts';
import type { z } from 'zod';

export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    message: string,
    readonly code: ApiErrorCode | 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE',
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
  }
}

interface RequestOptions<Schema extends z.ZodType> {
  schema: Schema;
  signal?: AbortSignal;
  /** Failure statuses whose body still matches `schema`. */
  alsoAccept?: readonly number[];
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function toApiError(body: unknown): ApiError {
  const parsed = apiErrorResponseSchema.safeParse(body);
  if (!parsed.success) {
    return new ApiError('The server is not available right now.', 'UNEXPECTED_RESPONSE');
  }
  const { code, message, details } = parsed.data.error;
  return new ApiError(message, code, details);
}

export async function apiGet<Schema extends z.ZodType>(
  path: string,
  { schema, signal, alsoAccept = [] }: RequestOptions<Schema>,
): Promise<z.infer<Schema>> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      headers: { Accept: 'application/json' },
      ...(signal && { signal }),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    throw new ApiError('Check your internet connection and try again.', 'NETWORK_ERROR');
  }

  const body = await readJson(response);
  const parsed = schema.safeParse(body);
  if (parsed.success && (response.ok || alsoAccept.includes(response.status))) {
    return parsed.data;
  }
  throw toApiError(body);
}
