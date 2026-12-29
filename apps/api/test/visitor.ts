import { randomInt, randomUUID } from 'node:crypto';
import {
  apiErrorResponseSchema,
  companySchema,
  currentSessionSchema,
  type ApiErrorCode,
  type Company,
  type CurrentSession,
  type Role,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response, type Test } from 'supertest';
import { WEB_ORIGIN } from './create-test-app.js';
import type { TestInbox } from './test-inbox.js';

export const PASSWORD = 'correct horse battery';

export const companyProfile = {
  name: 'Kigali Traders',
  registrationNumber: null,
  email: null,
  phone: null,
  address: null,
  currency: 'RWF',
  timeZone: 'Africa/Kigali',
};

/** Tests share one database, so each uses its own addresses. */
export function uniqueEmail(name = 'person'): string {
  return `${name}-${randomUUID()}@example.test`;
}

export function errorCode(response: Response): ApiErrorCode {
  return apiErrorResponseSchema.parse(response.body).error.code;
}

/** Someone using the web app in one browser, with their own cookies and network address. */
export class Visitor {
  private readonly agent: ReturnType<typeof request.agent>;
  private readonly address = `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(256))}`;

  constructor(
    app: NestExpressApplication,
    private readonly inbox: TestInbox,
    readonly email = uniqueEmail(),
  ) {
    this.agent = request.agent(app.getHttpServer());
  }

  get(path: string): Test {
    return this.agent.get(`/api${path}`).set('X-Forwarded-For', this.address);
  }

  post(path: string, body?: object): Test {
    return this.change(this.agent.post(`/api${path}`), body);
  }

  put(path: string, body: object): Test {
    return this.change(this.agent.put(`/api${path}`), body);
  }

  patch(path: string, body: object): Test {
    return this.change(this.agent.patch(`/api${path}`), body);
  }

  delete(path: string): Test {
    return this.change(this.agent.delete(`/api${path}`));
  }

  private change(test: Test, body?: object): Test {
    return test.set('X-Forwarded-For', this.address).set('Origin', WEB_ORIGIN).send(body);
  }

  async signUp(): Promise<this> {
    await this.post('/auth/sign-up', { email: this.email }).expect(202);
    const token = await this.inbox.linkToken(this.email);
    await this.post('/auth/sign-up/complete', {
      token,
      fullName: 'Test Person',
      password: PASSWORD,
    }).expect(204);
    return this;
  }

  signIn(password = PASSWORD): Test {
    return this.post('/auth/sign-in', { email: this.email, password });
  }

  async session(): Promise<CurrentSession> {
    const response = await this.get('/auth/session').expect(200);
    return currentSessionSchema.parse(response.body);
  }

  async createCompany(name = companyProfile.name): Promise<Company> {
    const response = await this.post('/companies', { ...companyProfile, name }).expect(201);
    return companySchema.parse(response.body);
  }

  /** Invites a new person, who accepts and creates an account. */
  async addMember(member: Visitor, role: Role): Promise<Visitor> {
    await this.post('/invitations', { email: member.email, role }).expect(201);
    await member
      .post('/invitation-links/accept-as-new-user', {
        token: await this.inbox.linkToken(member.email),
        fullName: `Test ${role}`,
        password: PASSWORD,
      })
      .expect(204);
    return member;
  }
}
