import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { TestInbox } from './test-inbox.js';
import { companyProfile, errorCode, PASSWORD, uniqueEmail, Visitor } from './visitor.js';

const NEW_PASSWORD = 'a different long password';

describe('accounts', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  const visitor = (email?: string) => new Visitor(app, inbox, email);

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('sign-up', () => {
    it('creates an account and signs in after the email link is followed', async () => {
      const person = await visitor().signUp();

      expect(await person.session()).toMatchObject({
        user: { email: person.email, fullName: 'Test Person' },
        activeCompany: null,
        companies: [],
      });
    });

    it('does not store the password or the link as readable text', async () => {
      const person = await visitor().signUp();
      const user = await prisma.user.findUniqueOrThrow({ where: { email: person.email } });
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);

      const pending = visitor();
      await pending.post('/auth/sign-up', { email: pending.email }).expect(202);
      const token = await inbox.linkToken(pending.email);
      const stored = await prisma.emailToken.findFirstOrThrow({ where: { email: pending.email } });
      expect(stored.tokenHash).not.toBe(token);
    });

    it('accepts each link only once, even at the same moment', async () => {
      const person = visitor();
      await person.post('/auth/sign-up', { email: person.email }).expect(202);
      const input = {
        token: await inbox.linkToken(person.email),
        fullName: 'Test Person',
        password: PASSWORD,
      };

      const responses = await Promise.all([
        visitor().post('/auth/sign-up/complete', input),
        visitor().post('/auth/sign-up/complete', input),
      ]);

      expect(responses.map(({ status }) => status).sort()).toEqual([204, 410]);
    });

    it('refuses an expired link', async () => {
      const person = visitor();
      await person.post('/auth/sign-up', { email: person.email }).expect(202);
      const token = await inbox.linkToken(person.email);
      await prisma.emailToken.updateMany({
        where: { email: person.email },
        data: { expiresAt: new Date(0) },
      });

      const response = await person
        .post('/auth/sign-up/complete', { token, fullName: 'Test Person', password: PASSWORD })
        .expect(410);

      expect(errorCode(response)).toBe('LINK_INVALID');
    });

    it('does not reveal that an email address already has an account', async () => {
      const person = await visitor().signUp();
      const stranger = visitor();

      const taken = await stranger.post('/auth/sign-up', { email: person.email.toUpperCase() });
      const free = await stranger.post('/auth/sign-up', { email: uniqueEmail() });

      expect([taken.status, taken.text]).toEqual([free.status, free.text]);
      expect((await inbox.message(person.email, 2)).subject).toContain('already have');
    });

    it('refuses a short password', async () => {
      const response = await visitor()
        .post('/auth/sign-up/complete', { token: 'any', fullName: 'Test', password: 'short' })
        .expect(422);

      expect(response.body).toMatchObject({
        error: { details: [{ path: 'password', message: 'validation.passwordTooShort' }] },
      });
    });
  });

  describe('sign-in and sign-out', () => {
    it('answers a wrong password and an unknown address in the same way', async () => {
      const person = await visitor().signUp();

      const wrongPassword = await person.signIn('not the password').expect(401);
      const unknownAddress = await visitor().signIn().expect(401);

      expect(errorCode(wrongPassword)).toBe('INVALID_CREDENTIALS');
      expect(errorCode(unknownAddress)).toBe('INVALID_CREDENTIALS');
    });

    it('sets a cookie that scripts cannot read', async () => {
      const person = await visitor().signUp();

      const response = await person.signIn().expect(204);

      const cookie = String(response.headers['set-cookie']);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
    });

    it('opens the only company of a user', async () => {
      const person = await visitor().signUp();
      const company = await person.createCompany();

      const otherBrowser = visitor(person.email);
      await otherBrowser.signIn().expect(204);

      expect((await otherBrowser.session()).activeCompany?.id).toBe(company.id);
    });

    it('ends the session on the server when signing out', async () => {
      const person = await visitor().signUp();
      const signedIn = await person.signIn().expect(204);
      const cookie = String(signedIn.headers['set-cookie']).split(';')[0] ?? '';

      await person.post('/auth/sign-out').expect(204);

      await person.get('/auth/session').expect(401);
      await request(app.getHttpServer()).get('/api/auth/session').set('Cookie', cookie).expect(401);
    });

    it('refuses an expired session', async () => {
      const person = await visitor().signUp();
      await prisma.session.updateMany({
        where: { user: { email: person.email } },
        data: { expiresAt: new Date(0) },
      });

      await person.get('/auth/session').expect(401);
    });

    it('stops repeated password guesses', async () => {
      const person = await visitor().signUp();
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await person.signIn('not the password').expect(401);
      }

      expect(errorCode(await person.signIn())).toBe('TOO_MANY_REQUESTS');
      await visitor(person.email).signIn().expect(204);
    });
  });

  it('stops someone from trying many links', async () => {
    const guesser = visitor();
    const tryLink = () =>
      guesser.post('/auth/reset-password', { token: 'a'.repeat(43), password: PASSWORD });
    for (let attempt = 0; attempt < 50; attempt += 1) {
      await tryLink().expect(410);
    }

    expect(errorCode(await tryLink())).toBe('TOO_MANY_REQUESTS');
  });

  describe('password reset', () => {
    it('changes the password and ends every session', async () => {
      const person = await visitor().signUp();
      await person.post('/auth/forgot-password', { email: person.email }).expect(202);
      const token = await inbox.linkToken(person.email, 2);

      await visitor().post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(204);

      await person.get('/auth/session').expect(401);
      await person.signIn(PASSWORD).expect(401);
      await person.signIn(NEW_PASSWORD).expect(204);
      await visitor().post('/auth/reset-password', { token, password: PASSWORD }).expect(410);
    });

    it('gives the same answer for an unknown address and sends nothing', async () => {
      const stranger = visitor();

      await stranger.post('/auth/forgot-password', { email: stranger.email }).expect(202);

      expect(inbox.messagesTo(stranger.email)).toEqual([]);
    });

    it('does not accept a sign-up link', async () => {
      const person = visitor();
      await person.post('/auth/sign-up', { email: person.email }).expect(202);
      const token = await inbox.linkToken(person.email);

      await person.post('/auth/reset-password', { token, password: NEW_PASSWORD }).expect(410);
    });
  });

  describe('account settings', () => {
    it('changes the name', async () => {
      const person = await visitor().signUp();

      await person.patch('/account', { fullName: '  New Name ' }).expect(204);

      expect((await person.session()).user.fullName).toBe('New Name');
    });

    it('needs the current password to change it, then signs out other browsers', async () => {
      const person = await visitor().signUp();
      const otherBrowser = visitor(person.email);
      await otherBrowser.signIn().expect(204);

      const refused = await person.post('/account/password', {
        currentPassword: 'not the password',
        newPassword: NEW_PASSWORD,
      });
      expect(errorCode(refused)).toBe('WRONG_PASSWORD');

      await person
        .post('/account/password', { currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
        .expect(204);
      await person.get('/auth/session').expect(200);
      await otherBrowser.get('/auth/session').expect(401);
    });
  });

  it('refuses changes sent from another website', async () => {
    const person = await visitor().signUp();

    const response = await person
      .post('/companies', companyProfile)
      .set('Origin', 'https://attacker.test')
      .expect(403);

    expect(errorCode(response)).toBe('ORIGIN_NOT_ALLOWED');
  });
});
