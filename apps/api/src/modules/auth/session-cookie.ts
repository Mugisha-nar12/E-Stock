import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { ENV } from '../../config/env.module.js';
import type { Env } from '../../config/env.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class SessionCookie {
  private readonly name: string;
  private readonly options: CookieOptions;

  constructor(@Inject(ENV) env: Env) {
    // With the __Host- prefix, browsers refuse a cookie set by another subdomain.
    this.name = env.COOKIE_SECURE ? '__Host-estock_session' : 'estock_session';
    this.options = { httpOnly: true, sameSite: 'lax', secure: env.COOKIE_SECURE, path: '/' };
  }

  read(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, unknown>;
    const value = cookies[this.name];
    return typeof value === 'string' ? value : undefined;
  }

  /** The database decides when a session ends. The cookie only has to last at least as long. */
  write(response: Response, token: string): void {
    response.cookie(this.name, token, { ...this.options, maxAge: THIRTY_DAYS_MS });
  }

  clear(response: Response): void {
    response.clearCookie(this.name, this.options);
  }
}
