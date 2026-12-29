import { vi } from 'vitest';
import type { MailMessage } from '../src/modules/mail/mailer.js';

/** Stands in for the mail server and keeps every message. */
export class TestInbox {
  isAvailable = true;
  private readonly messages: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    if (!this.isAvailable) {
      return Promise.reject(new Error('The mail server is not available.'));
    }
    this.messages.push(message);
    return Promise.resolve();
  }

  messagesTo(email: string): MailMessage[] {
    return this.messages.filter(({ to }) => to === email);
  }

  /** Waits for the nth message, because some emails are sent after the response. */
  async message(email: string, position = 1): Promise<MailMessage> {
    return vi.waitUntil(() => this.messagesTo(email)[position - 1]);
  }

  /** The secret value at the end of the link in a message. */
  async linkToken(email: string, position = 1): Promise<string> {
    const { text } = await this.message(email, position);
    const token = /#token=(\S+)/.exec(text)?.[1];
    if (!token) {
      throw new Error('The message has no link.');
    }
    return token;
  }
}
