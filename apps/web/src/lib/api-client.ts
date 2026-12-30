import { apiErrorResponseSchema, type ApiErrorCode, type ApiErrorDetail } from '@e-stock/contracts';
import { z } from 'zod';

export type ClientErrorCode = ApiErrorCode | 'NETWORK_ERROR' | 'UNEXPECTED_RESPONSE';

/** A failed request. Screens show the text for `code`, in the user's language. */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    message: string,
    readonly code: ClientErrorCode,
    /** The fields that the server refused. */
    readonly details: readonly ApiErrorDetail[] = [],
  ) {
    super(message);
  }
}

/** For requests that answer without content. */
export const noContent = z.void();

interface RequestOptions<Schema extends z.ZodType> {
  schema: Schema;
  signal?: AbortSignal;
  /** Failure statuses whose body still matches `schema`. */
  alsoAccept?: readonly number[];
}

interface SendOptions<Schema extends z.ZodType> extends RequestOptions<Schema> {
  body?: object;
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
    return new ApiError('The server sent an unexpected answer.', 'UNEXPECTED_RESPONSE');
  }
  const { code, message, details } = parsed.data.error;
  return new ApiError(message, code, details);
}

async function request<Schema extends z.ZodType>(
  method: string,
  path: string,
  { schema, signal, alsoAccept = [], body }: SendOptions<Schema>,
): Promise<z.infer<Schema>> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
      ...(signal && { signal }),
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    throw new ApiError('The server cannot be reached.', 'NETWORK_ERROR');
  }

  const responseBody = await readJson(response);
  const parsed = schema.safeParse(responseBody);
  if (parsed.success && (response.ok || alsoAccept.includes(response.status))) {
    return parsed.data;
  }
  throw toApiError(responseBody);
}

export function apiGet<Schema extends z.ZodType>(
  path: string,
  options: RequestOptions<Schema>,
): Promise<z.infer<Schema>> {
  return request('GET', path, options);
}

export function apiSend<Schema extends z.ZodType>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  options: SendOptions<Schema>,
): Promise<z.infer<Schema>> {
  return request(method, path, options);
}
