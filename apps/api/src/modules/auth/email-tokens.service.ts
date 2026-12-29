import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import type { Database } from '../../database/prisma.service.js';
import type { EmailTokenPurpose } from '../../generated/prisma/client.js';
import { createToken, hashToken } from './token.js';

const HOUR_MS = 60 * 60 * 1000;

const LIFETIME_MS: Record<EmailTokenPurpose, number> = {
  SIGN_UP: 24 * HOUR_MS,
  PASSWORD_RESET: HOUR_MS,
};

export function invalidLinkException(): AppException {
  return new AppException(
    'LINK_INVALID',
    HttpStatus.GONE,
    'This link has expired or was already used. Ask for a new one.',
  );
}

@Injectable()
export class EmailTokensService {
  /** Creates a link value. Earlier links for the same purpose stop working. */
  async issue(database: Database, purpose: EmailTokenPurpose, email: string): Promise<string> {
    const { token, tokenHash } = createToken();
    await database.emailToken.deleteMany({ where: { purpose, email } });
    await database.emailToken.create({
      data: { purpose, email, tokenHash, expiresAt: new Date(Date.now() + LIFETIME_MS[purpose]) },
    });
    return token;
  }

  /** Uses up a link and returns its email address. Two requests can never use the same link. */
  async redeem(database: Database, purpose: EmailTokenPurpose, token: string): Promise<string> {
    const tokenHash = hashToken(token);
    const [emailToken] = await database.emailToken.findMany({
      where: { tokenHash, purpose, expiresAt: { gt: new Date() } },
    });
    const { count } = await database.emailToken.deleteMany({ where: { tokenHash, purpose } });
    if (!emailToken || count === 0) {
      throw invalidLinkException();
    }
    return emailToken.email;
  }
}
