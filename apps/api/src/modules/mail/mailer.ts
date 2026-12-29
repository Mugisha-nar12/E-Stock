import { Inject, Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { ENV } from '../../config/env.module.js';
import type { Env } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

const SMTP_TIMEOUT_MS = 10_000;

@Injectable()
export class Mailer {
  private readonly transport: Transporter;

  constructor(@Inject(ENV) env: Env) {
    this.transport = createTransport(
      {
        url: env.SMTP_URL,
        connectionTimeout: SMTP_TIMEOUT_MS,
        greetingTimeout: SMTP_TIMEOUT_MS,
        socketTimeout: SMTP_TIMEOUT_MS,
      },
      { from: env.MAIL_FROM },
    );
  }

  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail(message);
  }
}
