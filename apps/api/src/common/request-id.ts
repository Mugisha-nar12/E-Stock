import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Gives each request an ID that appears in its response header, error body and log lines.
 * It runs before the body is parsed, so malformed requests get an ID too.
 */
export function assignRequestId(request: Request, response: Response, next: NextFunction): void {
  request.id = randomUUID();
  response.setHeader('X-Request-Id', request.id);
  next();
}
