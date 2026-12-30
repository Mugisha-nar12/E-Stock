import type { Role } from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './create-test-app.js';
import { addStaff } from './shop.js';
import { TestInbox } from './test-inbox.js';
import { buy, createBusiness, saved, sell, type Business } from './trading.js';
import { errorCode, Visitor } from './visitor.js';

const UNKNOWN_ID = '01900000-0000-7000-8000-000000000000';

const PUBLIC_ROUTES = [
  'GET /health',
  'POST /auth/sign-up',
  'POST /auth/sign-up/complete',
  'POST /auth/sign-in',
  'POST /auth/sign-out',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'POST /invitation-links/preview',
  'POST /invitation-links/accept-as-new-user',
];

/** Need a sign-in, but no company. */
const PERSONAL_ROUTES = [
  'GET /auth/session',
  'PATCH /account',
  'POST /account/password',
  'POST /companies',
  'POST /companies/switch',
  'POST /invitation-links/accept',
];

const EVERY_ROLE = [
  'GET /company',
  'GET /locations',
  'GET /categories',
  'GET /products',
  'GET /products/:id',
  'GET /stock/products',
  'GET /stock/products/:id',
  'GET /stock/summary',
  'GET /stock/movements',
  'POST /stock/entries',
  'GET /transfers',
  'GET /transfers/locations',
  'GET /transfers/:id',
  'POST /transfers',
  'POST /transfers/:id/cancellation',
  'POST /transfers/:id/dispatch',
  'POST /transfers/:id/receipt',
  'GET /sales',
  'GET /sales/:id',
  'POST /sales',
  'GET /customers',
  'POST /customers',
];

const MANAGERS_AND_OWNERS = [
  'POST /categories',
  'PUT /categories/:id',
  'DELETE /categories/:id',
  'POST /products',
  'PUT /products/:id',
  'POST /stock/corrections',
  'POST /stock/transactions/:id/reversal',
  'POST /transfers/:id/approval',
  'POST /transfers/:id/rejection',
  'GET /suppliers',
  'POST /suppliers',
  'PUT /suppliers/:id',
  'GET /purchases',
  'GET /purchases/:id',
  'POST /purchases',
  'POST /purchases/:id/cancellation',
  'POST /sales/:id/cancellation',
  'PUT /customers/:id',
  'GET /reports/stock',
  'GET /reports/movements',
  'GET /reports/purchases',
  'GET /reports/purchases/products',
  'GET /reports/sales',
  'GET /reports/sales/products',
];

const OWNERS_ONLY = [
  'PUT /company',
  'PUT /company/settings',
  'GET /members',
  'PATCH /members/:id',
  'GET /invitations',
  'POST /invitations',
  'POST /invitations/:id/resend',
  'DELETE /invitations/:id',
  'POST /locations',
  'PUT /locations/:id',
  'GET /setup',
  'POST /setup',
  'POST /setup/suggestion',
  'GET /activity',
];

const COMPANY_ROUTES = [...EVERY_ROLE, ...MANAGERS_AND_OWNERS, ...OWNERS_ONLY];

interface RouterLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** Lists what the running server really offers. */
function routesOf(app: NestExpressApplication): string[] {
  const { router } = app.getHttpAdapter().getInstance() as unknown as {
    router: { stack: RouterLayer[] };
  };
  return router.stack.flatMap(({ route }) =>
    route?.path.startsWith('/api/')
      ? Object.keys(route.methods).map(
          (method) =>
            `${method.toUpperCase()} ${route.path.replace(/^\/api/, '').replace(/:\w+/g, ':id')}`,
        )
      : [],
  );
}

function send(person: Visitor, route: string, id = UNKNOWN_ID) {
  const [method = '', pattern = ''] = route.split(' ');
  const path = pattern.replace(':id', id);
  switch (method) {
    case 'GET':
      return person.get(path);
    case 'POST':
      return person.post(path, {});
    case 'PUT':
      return person.put(path, {});
    case 'PATCH':
      return person.patch(path, {});
    case 'DELETE':
      return person.delete(path);
    default:
      throw new Error(`The test cannot send ${route}.`);
  }
}

/** Every route of the server appears in one of the lists above, so a new one needs a decision. */
describe('access to every route', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let business: Business;
  const visitor = () => new Visitor(app, inbox);

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    business = await createBusiness(app, inbox);
  });

  afterAll(async () => {
    await app.close();
  });

  it('is described in this test', () => {
    expect(routesOf(app).sort()).toEqual(
      [...PUBLIC_ROUTES, ...PERSONAL_ROUTES, ...COMPANY_ROUTES].sort(),
    );
  });

  it('needs a sign-in, except for the public routes', async () => {
    const stranger = visitor();
    for (const route of [...PERSONAL_ROUTES, ...COMPANY_ROUTES]) {
      expect((await send(stranger, route)).status, route).toBe(401);
    }
  });

  it('needs a company for company data', async () => {
    const person = await visitor().signUp();
    for (const route of COMPANY_ROUTES) {
      const response = await send(person, route);
      expect(response.status, route).toBe(403);
      expect(errorCode(response), route).toBe('NO_ACTIVE_COMPANY');
    }
  });

  it.each<[Role, string[], string[]]>([
    ['EMPLOYEE', EVERY_ROLE, [...MANAGERS_AND_OWNERS, ...OWNERS_ONLY]],
    ['MANAGER', [...EVERY_ROLE, ...MANAGERS_AND_OWNERS], OWNERS_ONLY],
    ['OWNER', COMPANY_ROUTES, []],
  ])('follows the role of an %s', async (role, allowed, refused) => {
    const person =
      role === 'OWNER'
        ? business.owner
        : await addStaff(business.owner, visitor(), role, [business.shop.id]);

    for (const route of refused) {
      expect((await send(person, route)).status, route).toBe(403);
    }
    // Empty bodies and an unknown ID change nothing, so these stop later, at 404 or 422.
    for (const route of allowed) {
      expect([200, 404, 422], route).toContain((await send(person, route)).status);
    }
  });

  it('never opens a record of another company', async () => {
    const { owner, shop, warehouse, rice, supplier, customer } = business;
    const created = async (path: string, body: object) =>
      ((await owner.post(path, body).expect(201)).body as { id: string }).id;
    const purchase = await saved(buy(business, [[rice, '10', '900']]));
    const sale = await saved(sell(business, [[rice, '1', '1200']]));
    const ids: Record<string, string> = {
      locations: shop.id,
      products: rice.id,
      suppliers: supplier.id,
      customers: customer.id,
      purchases: purchase.id,
      sales: sale.id,
      categories: await created('/categories', { name: 'Food', description: null }),
      invitations: await created('/invitations', {
        email: visitor().email,
        role: 'EMPLOYEE',
      }),
      members: ((await owner.get('/members').expect(200)).body as { id: string }[])[0]?.id ?? '',
      transfers: await created('/transfers', {
        requestKey: crypto.randomUUID(),
        fromLocationId: shop.id,
        toLocationId: warehouse.id,
        note: null,
        items: [{ productId: rice.id, quantity: '1' }],
      }),
    };
    const other = await createBusiness(app, inbox);

    const readable = COMPANY_ROUTES.filter((route) => /^(GET|DELETE) .*:id/.test(route));
    for (const route of readable) {
      const kind = route.split('/').at(-2) ?? '';
      expect(ids[kind], route).toBeTruthy();
      expect((await send(other.owner, route, ids[kind])).status, route).toBe(404);
    }
    const reason = { reason: 'Not mine' };
    const items = { items: [{ productId: rice.id, quantity: '1' }], note: null };
    const changes: [string, object][] = [
      [`/purchases/${ids.purchases ?? ''}/cancellation`, reason],
      [`/sales/${ids.sales ?? ''}/cancellation`, reason],
      [`/transfers/${ids.transfers ?? ''}/approval`, {}],
      [`/transfers/${ids.transfers ?? ''}/rejection`, reason],
      [`/transfers/${ids.transfers ?? ''}/cancellation`, reason],
      [`/transfers/${ids.transfers ?? ''}/dispatch`, items],
      [`/transfers/${ids.transfers ?? ''}/receipt`, items],
      [`/invitations/${ids.invitations ?? ''}/resend`, {}],
    ];
    for (const [path, body] of changes) {
      expect((await other.owner.post(path, body)).status, path).toBe(404);
    }
  });
});
