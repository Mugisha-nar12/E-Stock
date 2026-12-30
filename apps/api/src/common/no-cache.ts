import type { NextFunction, Request, Response } from 'express';

/** Keeps business data out of browser and proxy caches, where it would outlive the session. */
export function forbidCaching(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader('Cache-Control', 'no-store');
  next();
}
