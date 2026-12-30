import { activityPageSchema, contactPageSchema, contactSchema } from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './create-test-app.js';
import { contactInput } from './shop.js';
import { TestInbox } from './test-inbox.js';
import { Visitor } from './visitor.js';

describe.each(['suppliers', 'customers'] as const)('%s', (kind) => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;

  async function createOwner(): Promise<Visitor> {
    const owner = await new Visitor(app, inbox).signUp();
    await owner.createCompany();
    return owner;
  }

  const create = async (person: Visitor, changes: object = {}) =>
    contactSchema.parse(
      (await person.post(`/${kind}`, { ...contactInput, ...changes }).expect(201)).body,
    );
  const namesFor = async (person: Visitor, query = '') =>
    contactPageSchema
      .parse((await person.get(`/${kind}?${query}`).expect(200)).body)
      .items.map(({ name }) => name);

  beforeAll(async () => {
    app = await createTestApp({ inbox });
  });

  afterAll(async () => {
    await app.close();
  });

  it('are added, found, changed and taken out of use', async () => {
    const owner = await createOwner();
    const uwase = await create(owner, { name: 'Uwase', phone: '', email: '', address: '' });
    expect(uwase).toMatchObject({ phone: null, email: null, address: null, status: 'ACTIVE' });
    await create(owner, { name: 'Gasabo 100%', phone: '+250 788', email: 'Sales@Example.test' });

    expect(await namesFor(owner)).toEqual(['Gasabo 100%', 'Uwase']);
    expect(await namesFor(owner, 'search=UWA')).toEqual(['Uwase']);
    expect(await namesFor(owner, 'search=788')).toEqual(['Gasabo 100%']);
    expect(await namesFor(owner, 'search=sales@')).toEqual(['Gasabo 100%']);
    expect(await namesFor(owner, `search=${encodeURIComponent('%')}`)).toEqual(['Gasabo 100%']);

    await owner
      .put(`/${kind}/${uwase.id}`, { ...contactInput, name: 'Uwase Ltd', status: 'INACTIVE' })
      .expect(200);
    expect(await namesFor(owner)).toEqual(['Gasabo 100%']);
    expect(await namesFor(owner, 'status=INACTIVE')).toEqual(['Uwase Ltd']);

    const activity = activityPageSchema.parse((await owner.get('/activity').expect(200)).body);
    const word = kind.slice(0, -1);
    expect(activity.items[0]).toMatchObject({ action: `${word}.updated`, subject: 'Uwase Ltd' });
  });

  it('refuse a missing name and a wrong email address', async () => {
    const owner = await createOwner();
    await owner.post(`/${kind}`, { ...contactInput, name: ' ' }).expect(422);
    await owner.post(`/${kind}`, { ...contactInput, email: 'nobody' }).expect(422);
  });

  it('stay inside their company', async () => {
    const [owner, stranger] = [await createOwner(), await createOwner()];
    const { id } = await create(owner);
    expect(await namesFor(stranger)).toEqual([]);
    await stranger.put(`/${kind}/${id}`, contactInput).expect(404);
    await new Visitor(app, inbox).get(`/${kind}`).expect(401);
  });

  it('are open to each role as agreed', async () => {
    const owner = await createOwner();
    const { id } = await create(owner);
    const manager = await owner.addMember(new Visitor(app, inbox), 'MANAGER');
    const employee = await owner.addMember(new Visitor(app, inbox), 'EMPLOYEE');

    await create(manager);
    await manager.put(`/${kind}/${id}`, contactInput).expect(200);
    const employeeStatus = kind === 'customers' ? [200, 201] : [403, 403];
    await employee.get(`/${kind}`).expect(employeeStatus[0] ?? 0);
    await employee.post(`/${kind}`, contactInput).expect(employeeStatus[1] ?? 0);
    await employee.put(`/${kind}/${id}`, contactInput).expect(403);
  });
});
