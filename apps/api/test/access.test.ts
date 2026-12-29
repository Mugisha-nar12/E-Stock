import {
  invitationListSchema,
  memberListSchema,
  sentInvitationSchema,
  type Invitation,
  type Member,
  type Role,
} from '@e-stock/contracts';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { TestInbox } from './test-inbox.js';
import { companyProfile, errorCode, uniqueEmail, Visitor } from './visitor.js';

const UNKNOWN_ID = '01900000-0000-7000-8000-000000000000';

@Controller('test-access')
class RouteWithoutRuleController {
  @Get()
  open(): string {
    return 'should never be reached';
  }
}

describe('companies and access', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  const visitor = (email?: string) => new Visitor(app, inbox, email);

  async function createOwner(): Promise<Visitor> {
    const owner = await visitor().signUp();
    await owner.createCompany();
    return owner;
  }

  async function membersOf(owner: Visitor): Promise<Member[]> {
    return memberListSchema.parse((await owner.get('/members').expect(200)).body);
  }

  async function memberOf(owner: Visitor, email: string): Promise<Member> {
    const member = (await membersOf(owner)).find((candidate) => candidate.email === email);
    if (!member) {
      throw new Error(`${email} is not a member.`);
    }
    return member;
  }

  async function invite(owner: Visitor, email: string, role: Role): Promise<Invitation> {
    const response = await owner.post('/invitations', { email, role }).expect(201);
    return sentInvitationSchema.parse(response.body);
  }

  async function openInvitations(owner: Visitor): Promise<Invitation[]> {
    return invitationListSchema.parse((await owner.get('/invitations').expect(200)).body);
  }

  beforeAll(async () => {
    app = await createTestApp({ inbox, controllers: [RouteWithoutRuleController] });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('company isolation', () => {
    let ownerA: Visitor;
    let ownerB: Visitor;
    let companyBId: string;

    beforeAll(async () => {
      ownerA = await visitor().signUp();
      await ownerA.createCompany('Company A');
      ownerB = await visitor().signUp();
      companyBId = (await ownerB.createCompany('Company B')).id;
    });

    it('shows only data of the company the user works in', async () => {
      await invite(ownerB, uniqueEmail(), 'EMPLOYEE');

      expect((await ownerA.get('/company')).body).toMatchObject({ name: 'Company A' });
      expect((await membersOf(ownerA)).map(({ email }) => email)).toEqual([ownerA.email]);
      expect(await openInvitations(ownerA)).toEqual([]);
      expect((await ownerA.session()).companies.map(({ name }) => name)).toEqual(['Company A']);
    });

    it('refuses to switch to a company of someone else', async () => {
      await ownerA.post('/companies/switch', { companyId: companyBId }).expect(403);

      expect((await ownerA.session()).activeCompany?.name).toBe('Company A');
    });

    it('ignores a company ID in the request', async () => {
      await ownerA
        .put('/company', { ...companyProfile, name: 'Company A', id: companyBId })
        .expect(200);
      await ownerA
        .post('/invitations', { email: uniqueEmail(), role: 'OWNER', companyId: companyBId })
        .expect(201);

      expect((await ownerB.get('/company')).body).toMatchObject({ name: 'Company B' });
      const leaked = await prisma.invitation.count({
        where: { companyId: companyBId, role: 'OWNER' },
      });
      expect(leaked).toBe(0);
    });

    it('answers as if the users and invitations of another company do not exist', async () => {
      const memberB = await memberOf(ownerB, ownerB.email);
      const invitationB = await invite(ownerB, uniqueEmail(), 'EMPLOYEE');

      await ownerA.patch(`/members/${memberB.id}`, { role: 'EMPLOYEE' }).expect(404);
      await ownerA.patch(`/members/${UNKNOWN_ID}`, { role: 'EMPLOYEE' }).expect(404);
      await ownerA.post(`/invitations/${invitationB.id}/resend`).expect(404);
      await ownerA.delete(`/invitations/${invitationB.id}`).expect(404);

      expect(await memberOf(ownerB, ownerB.email)).toMatchObject({ role: 'OWNER' });
      expect(await openInvitations(ownerB)).toContainEqual(
        expect.objectContaining({ id: invitationB.id }),
      );
    });

    it('uses the role that the user has in each company', async () => {
      await invite(ownerB, ownerA.email, 'EMPLOYEE');
      await ownerA
        .post('/invitation-links/accept', { token: await inbox.linkToken(ownerA.email, 2) })
        .expect(204);

      expect((await ownerA.session()).activeCompany).toMatchObject({
        id: companyBId,
        role: 'EMPLOYEE',
      });
      await ownerA.get('/members').expect(403);

      const companyA = (await ownerA.session()).companies.find(({ name }) => name === 'Company A');
      await ownerA.post('/companies/switch', { companyId: companyA?.id }).expect(204);
      await ownerA.get('/members').expect(200);
    });
  });

  describe('permissions', () => {
    const ownerRequests: [string, (person: Visitor) => PromiseLike<{ status: number }>][] = [
      ['change the company profile', (person) => person.put('/company', companyProfile)],
      ['list users', (person) => person.get('/members')],
      ['change a user', (person) => person.patch(`/members/${UNKNOWN_ID}`, { role: 'OWNER' })],
      ['list invitations', (person) => person.get('/invitations')],
      ['invite', (person) => person.post('/invitations', { email: uniqueEmail(), role: 'OWNER' })],
      ['resend an invitation', (person) => person.post(`/invitations/${UNKNOWN_ID}/resend`)],
      ['cancel an invitation', (person) => person.delete(`/invitations/${UNKNOWN_ID}`)],
    ];

    it.each(['MANAGER', 'EMPLOYEE'] as const)('keeps a %s out of Owner work', async (role) => {
      const owner = await createOwner();
      const member = await owner.addMember(visitor(), role);

      await member.get('/company').expect(200);
      for (const [name, send] of ownerRequests) {
        expect((await send(member)).status, name).toBe(403);
      }
    });

    it('asks visitors to sign in and users without a company to choose one', async () => {
      const person = visitor();
      for (const [name, send] of ownerRequests) {
        expect((await send(person)).status, name).toBe(401);
      }
      await person.post('/companies', companyProfile).expect(401);

      await person.signUp();
      expect(errorCode(await person.get('/company').expect(403))).toBe('NO_ACTIVE_COMPANY');
    });

    it('refuses a route that has no access rule', async () => {
      const owner = await createOwner();

      await owner.get('/test-access').expect(403);
    });
  });

  describe('members', () => {
    it('applies a new role and removed access to the next request', async () => {
      const owner = await createOwner();
      const person = await owner.addMember(visitor(), 'EMPLOYEE');
      const { id } = await memberOf(owner, person.email);

      await owner.patch(`/members/${id}`, { role: 'OWNER' }).expect(200);
      await person.get('/members').expect(200);

      await owner.patch(`/members/${id}`, { status: 'INACTIVE' }).expect(200);
      await person.get('/company').expect(403);
      expect(await person.session()).toMatchObject({ activeCompany: null, companies: [] });

      await owner.patch(`/members/${id}`, { status: 'ACTIVE' }).expect(200);
      await person.get('/company').expect(200);
    });

    it('keeps the last active Owner', async () => {
      const owner = await createOwner();
      const { id } = await memberOf(owner, owner.email);

      const demoted = await owner.patch(`/members/${id}`, { role: 'MANAGER' }).expect(409);
      const deactivated = await owner.patch(`/members/${id}`, { status: 'INACTIVE' }).expect(409);

      expect([errorCode(demoted), errorCode(deactivated)]).toEqual(['LAST_OWNER', 'LAST_OWNER']);
    });

    it('keeps one Owner when two remove each other at the same moment', async () => {
      const first = await createOwner();
      const second = await first.addMember(visitor(), 'OWNER');
      const firstMember = await memberOf(first, first.email);
      const secondMember = await memberOf(first, second.email);

      await Promise.all([
        first.patch(`/members/${secondMember.id}`, { status: 'INACTIVE' }),
        second.patch(`/members/${firstMember.id}`, { status: 'INACTIVE' }),
      ]);

      const activeOwners = await prisma.companyMembership.count({
        where: { id: { in: [firstMember.id, secondMember.id] }, status: 'ACTIVE' },
      });
      expect(activeOwners).toBe(1);
    });
  });

  describe('invitations', () => {
    it('shows the invited person what they are joining', async () => {
      const owner = await createOwner();
      const email = uniqueEmail();
      await invite(owner, email, 'MANAGER');

      const response = await visitor()
        .post('/invitation-links/preview', { token: await inbox.linkToken(email) })
        .expect(200);

      expect(response.body).toEqual({
        companyName: 'Kigali Traders',
        email,
        role: 'MANAGER',
        hasAccount: false,
      });
    });

    it('refuses a second open invitation and an existing member', async () => {
      const owner = await createOwner();
      const email = uniqueEmail();
      await invite(owner, email, 'EMPLOYEE');

      const again = await owner.post('/invitations', { email, role: 'EMPLOYEE' }).expect(409);
      const member = await owner
        .post('/invitations', { email: owner.email, role: 'EMPLOYEE' })
        .expect(409);

      expect([errorCode(again), errorCode(member)]).toEqual(['INVITATION_OPEN', 'ALREADY_MEMBER']);
    });

    it('works only for the invited email address, and stays open after a refusal', async () => {
      const owner = await createOwner();
      const invited = await visitor().signUp();
      const other = await visitor().signUp();
      await invite(owner, invited.email, 'EMPLOYEE');
      const token = await inbox.linkToken(invited.email, 2);

      const refused = await other.post('/invitation-links/accept', { token }).expect(403);
      expect(errorCode(refused)).toBe('INVITATION_EMAIL_MISMATCH');

      await invited.post('/invitation-links/accept', { token }).expect(204);
      await invited.post('/invitation-links/accept', { token }).expect(410);
    });

    it('stops working when cancelled, sent again or expired', async () => {
      const owner = await createOwner();
      const email = uniqueEmail();
      const { id } = await invite(owner, email, 'EMPLOYEE');
      const preview = async (position: number) => {
        const token = await inbox.linkToken(email, position);
        return (await visitor().post('/invitation-links/preview', { token })).status;
      };

      await owner.post(`/invitations/${id}/resend`).expect(200);
      expect([await preview(1), await preview(2)]).toEqual([410, 200]);

      await prisma.invitation.update({ where: { id }, data: { expiresAt: new Date(0) } });
      expect(await preview(2)).toBe(410);

      await owner.post(`/invitations/${id}/resend`).expect(200);
      expect(await preview(3)).toBe(200);
      await owner.delete(`/invitations/${id}`).expect(204);
      expect(await preview(3)).toBe(410);
      expect(await openInvitations(owner)).toEqual([]);
    });

    it('is kept when its email cannot be sent', async () => {
      const owner = await createOwner();
      inbox.isAvailable = false;
      const response = await owner
        .post('/invitations', { email: uniqueEmail(), role: 'EMPLOYEE' })
        .expect(201)
        .then((result) => result)
        .finally(() => {
          inbox.isAvailable = true;
        });

      expect(sentInvitationSchema.parse(response.body).emailSent).toBe(false);
      expect(await openInvitations(owner)).toHaveLength(1);
    });
  });

  describe('audit record', () => {
    it('stores who did what in which company', async () => {
      const owner = await visitor().signUp();
      const company = await owner.createCompany();
      const member = await owner.addMember(visitor(), 'EMPLOYEE');
      const { id } = await memberOf(owner, member.email);
      await owner.patch(`/members/${id}`, { role: 'MANAGER' }).expect(200);

      const records = await prisma.auditLog.findMany({
        where: { companyId: company.id },
        include: { actor: true },
        orderBy: { createdAt: 'asc' },
      });

      expect(records.map(({ action, actor }) => [action, actor.email])).toEqual([
        ['company.created', owner.email],
        ['invitation.sent', owner.email],
        ['member.joined', member.email],
        ['member.updated', owner.email],
      ]);
      expect(records.at(-1)?.metadata).toEqual({
        before: { role: 'EMPLOYEE', status: 'ACTIVE', locationIds: [] },
        after: { role: 'MANAGER', status: 'ACTIVE', locationIds: [] },
      });
    });

    it('cannot be changed or deleted, even directly in the database', async () => {
      const owner = await createOwner();
      const { user } = await owner.session();
      const where = { actorUserId: user.id };

      await expect(
        prisma.auditLog.updateMany({ where, data: { action: 'changed' } }),
      ).rejects.toThrow();
      await expect(prisma.auditLog.deleteMany({ where })).rejects.toThrow();
      expect(await prisma.auditLog.count({ where })).toBe(2);
    });
  });
});
