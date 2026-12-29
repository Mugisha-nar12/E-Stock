import {
  categoryListSchema,
  locationListSchema,
  setupOptionsSchema,
  setupSuggestionSchema,
  type StartingPoint,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { TestInbox } from './test-inbox.js';
import { errorCode, Visitor } from './visitor.js';

const choices = {
  categories: [
    { name: 'Hives', description: 'Wooden hives' },
    { name: 'Honey', description: null },
  ],
  locations: [{ name: 'Honey room', code: 'honey-1', type: 'WAREHOUSE' }],
};

describe('company setup', () => {
  const inbox = new TestInbox();
  const advise = vi.fn<(description: string) => Promise<StartingPoint | null>>();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  async function createOwner(companyName?: string): Promise<Visitor> {
    const owner = await new Visitor(app, inbox).signUp();
    await owner.createCompany(companyName);
    return owner;
  }

  async function categoryNames(person: Visitor): Promise<string[]> {
    const response = await person.get('/categories').expect(200);
    return categoryListSchema.parse(response.body).map(({ name }) => name);
  }

  beforeAll(async () => {
    app = await createTestApp({ inbox, advisor: { isAvailable: true, advise } });
    prisma = app.get(PrismaService);
  });

  beforeEach(() => {
    advise.mockReset().mockResolvedValue(null);
  });

  afterAll(async () => {
    await app.close();
  });

  it('guesses the kind of business from the company name', async () => {
    const pharmacy = await createOwner('Kigali Pharmacy');
    const response = await pharmacy.get('/setup').expect(200);
    expect(setupOptionsSchema.parse(response.body)).toMatchObject({
      likelyBusinessType: 'PHARMACY',
      usesAi: true,
    });
    expect(advise).not.toHaveBeenCalled();
  });

  it('suggests what the AI service says, without saving it', async () => {
    const owner = await createOwner();
    advise.mockResolvedValue({
      businessType: 'OTHER',
      categories: [{ name: 'Hives', description: null }],
      locations: [],
    });

    const response = await owner.post('/setup/suggestion', { description: 'Bees' }).expect(200);

    expect(advise).toHaveBeenCalledWith('Bees');
    expect(setupSuggestionSchema.parse(response.body)).toMatchObject({
      source: 'AI',
      categories: [{ name: 'Hives' }],
    });
    expect(await categoryNames(owner)).toEqual([]);
  });

  it('uses the built-in lists when the AI service has no answer', async () => {
    const owner = await createOwner();
    const response = await owner.post('/setup/suggestion', { description: 'I sell shoes' });
    expect(setupSuggestionSchema.parse(response.body)).toMatchObject({
      source: 'BUILT_IN',
      businessType: 'CLOTHING',
    });
    await owner.post('/setup/suggestion', { description: ' ' }).expect(422);
  });

  it('limits how often one person can ask', async () => {
    const owner = await createOwner();
    for (let request = 0; request < 10; request += 1) {
      await owner.post('/setup/suggestion', { description: 'Bees' }).expect(200);
    }
    const refused = await owner.post('/setup/suggestion', { description: 'Bees' }).expect(429);
    expect(errorCode(refused)).toBe('TOO_MANY_REQUESTS');
    expect(advise).toHaveBeenCalledTimes(10);
  });

  it('adds what was chosen, leaves existing records alone and records each addition', async () => {
    const owner = await createOwner();
    await owner.post('/categories', { name: 'HONEY', description: 'Mine' }).expect(201);

    const first = await owner.post('/setup', choices).expect(200);
    expect(first.body).toEqual({ categoriesAdded: 1, locationsAdded: 1 });
    const second = await owner.post('/setup', choices).expect(200);
    expect(second.body).toEqual({ categoriesAdded: 0, locationsAdded: 0 });

    expect((await categoryNames(owner)).sort()).toEqual(['HONEY', 'Hives']);
    const locations = locationListSchema.parse((await owner.get('/locations')).body);
    expect(locations.map(({ code, status }) => [code, status])).toEqual([['HONEY-1', 'ACTIVE']]);
    const records = await prisma.auditLog.findMany({
      where: {
        actor: { email: owner.email },
        action: { in: ['category.created', 'location.created'] },
      },
    });
    expect(records).toHaveLength(3);
  });

  it('adds each record once when the button is pressed twice', async () => {
    const owner = await createOwner();
    const results = await Promise.all([
      owner.post('/setup', choices).expect(200),
      owner.post('/setup', choices).expect(200),
    ]);
    const added = results.map(({ body }) => (body as { categoriesAdded: number }).categoriesAdded);
    expect(added.sort()).toEqual([0, 2]);
    expect(await categoryNames(owner)).toHaveLength(2);
  });

  it('saves nothing when one of the choices is not valid', async () => {
    const owner = await createOwner();
    const location = { name: 'Shop', code: 'not a code', type: 'SHOP' };
    await owner.post('/setup', { ...choices, locations: [location] }).expect(422);
    expect(await categoryNames(owner)).toEqual([]);
  });

  it('ignores a company ID in the request', async () => {
    const [ownerA, ownerB] = await Promise.all([createOwner(), createOwner()]);
    const companyB = (await ownerB.session()).activeCompany;
    await ownerA.post('/setup', { ...choices, companyId: companyB?.id }).expect(200);
    expect(await categoryNames(ownerA)).toHaveLength(2);
    expect(await categoryNames(ownerB)).toEqual([]);
  });

  it.each(['MANAGER', 'EMPLOYEE'] as const)('is not for a %s', async (role) => {
    const owner = await createOwner();
    const member = await owner.addMember(new Visitor(app, inbox), role);
    await member.get('/setup').expect(403);
    await member.post('/setup/suggestion', { description: 'Bees' }).expect(403);
    await member.post('/setup', choices).expect(403);
    expect(advise).not.toHaveBeenCalled();
  });
});
