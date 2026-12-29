import { Module } from '@nestjs/common';
import { AccountEmails } from './account-emails.js';
import { Mailer } from './mailer.js';

@Module({
  providers: [Mailer, AccountEmails],
  exports: [AccountEmails],
})
export class MailModule {}
