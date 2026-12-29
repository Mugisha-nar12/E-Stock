import { Inject, Injectable } from '@nestjs/common';
import { ENV } from '../../config/env.module.js';
import type { Env } from '../../config/env.js';
import { Mailer } from './mailer.js';

interface InvitationEmail {
  to: string;
  companyName: string;
  invitedBy: string;
  token: string;
}

/** The emails that E-Stock sends. */
@Injectable()
export class AccountEmails {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly mailer: Mailer,
  ) {}

  async sendSignUpLink(to: string, token: string): Promise<void> {
    await this.mailer.send({
      to,
      subject: 'Confirm your email address for E-Stock',
      text: [
        'Welcome to E-Stock.',
        `Open this link to confirm your email address and finish creating your account:\n${this.link('/sign-up/complete', token)}`,
        'The link works once, for 24 hours. If you did not ask for this, you can ignore this email.',
      ].join('\n\n'),
    });
  }

  async sendAccountExists(to: string): Promise<void> {
    await this.mailer.send({
      to,
      subject: 'You already have an E-Stock account',
      text: [
        'Someone, probably you, tried to create an E-Stock account with this email address. You already have one.',
        `Sign in here:\n${this.env.WEB_ORIGIN}/sign-in`,
        `If you forgot your password, reset it here:\n${this.env.WEB_ORIGIN}/forgot-password`,
      ].join('\n\n'),
    });
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    await this.mailer.send({
      to,
      subject: 'Reset your E-Stock password',
      text: [
        `Open this link to choose a new password:\n${this.link('/reset-password', token)}`,
        'The link works once, for 1 hour. If you did not ask for this, you can ignore this email and your password stays the same.',
      ].join('\n\n'),
    });
  }

  async sendInvitation({ to, companyName, invitedBy, token }: InvitationEmail): Promise<void> {
    await this.mailer.send({
      to,
      subject: `Join ${companyName} on E-Stock`,
      text: [
        `${invitedBy} invited you to join ${companyName} on E-Stock.`,
        `Open this link to accept:\n${this.link('/invitation', token)}`,
        'The link works for 7 days. If you do not know this company, you can ignore this email.',
      ].join('\n\n'),
    });
  }

  /** The token follows a #, so browsers never send it to a server in an address or referrer. */
  private link(path: string, token: string): string {
    return `${this.env.WEB_ORIGIN}${path}#token=${token}`;
  }
}
