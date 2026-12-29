import type { Request } from 'express';
import type { ActiveSession } from './sessions.service.js';

/** A request after `SessionGuard` has checked it. Public routes have no session. */
export interface SessionRequest extends Request {
  activeSession?: ActiveSession;
}
