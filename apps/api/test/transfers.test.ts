import { randomUUID } from 'node:crypto';
import {
  activityPageSchema,
  apiErrorResponseSchema,
  stockItemSchema,
  stockMovementPageSchema,
  transferDetailsSchema,
  transferLocationListSchema,
  transferPageSchema,
  validationMessages,
  type Location,
  type Product,
  type StockItem,
  type TransferDetails,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Response, Test } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { addStaff, createLocation, createProduct, locationInput, productInput } from './shop.js';
import { TestInbox } from './test-inbox.js';
import { errorCode, Visitor } from './visitor.js';

function fieldErrors(response: Response) {
  return apiErrorResponseSchema.parse(response.body).error.details;
}

describe('transfers', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  /** A company with stock of two products in a warehouse, and an empty shop. */
  interface Business {
    owner: Visitor;
    warehouse: Location;
    shop: Location;
    rice: Product;
    sugar: Product;
  }

  async function createBusiness(): Promise<Business> {
    const owner = await new Visitor(app, inbox).signUp();
    await owner.createCompany();
    const business = {
      owner,
      warehouse: await createLocation(owner, 'WH-1'),
      shop: await createLocation(owner, 'SHOP-1'),
      rice: await createProduct(owner, 'RICE'),
      sugar: await createProduct(owner, 'SUGAR'),
    };
    await addStock(business, business.rice, '10');
    await addStock(business, business.sugar, '5.5');
    return business;
  }

  async function addStock({ owner, warehouse }: Business, product: Product, quantity: string) {
    await owner
      .post('/stock/entries', {
        type: 'STOCK_IN',
        quantity,
        locationId: warehouse.id,
        productId: product.id,
        reference: null,
        reason: 'Test',
        requestKey: randomUUID(),
      })
      .expect(201);
  }

  const staff = (
    { owner }: Business,
    role: 'MANAGER' | 'EMPLOYEE',
    ...locations: Location[]
  ): Promise<Visitor> =>
    addStaff(
      owner,
      new Visitor(app, inbox),
      role,
      locations.map(({ id }) => id),
    );

  /** Asks for goods from the warehouse to the shop. */
  function ask(
    { warehouse, shop, owner }: Business,
    quantities: [Product, string][],
    { person = owner, ...changes }: { person?: Visitor } & Record<string, unknown> = {},
  ): Test {
    return person.post('/transfers', {
      requestKey: randomUUID(),
      fromLocationId: warehouse.id,
      toLocationId: shop.id,
      note: null,
      items: toItems(quantities),
      ...changes,
    });
  }

  const toItems = (quantities: [Product, string][]) =>
    quantities.map(([{ id }, quantity]) => ({ productId: id, quantity }));

  const send = (person: Visitor, { id }: { id: string }, quantities: [Product, string][]): Test =>
    person.post(`/transfers/${id}/dispatch`, { items: toItems(quantities) });
  const receive = (
    person: Visitor,
    { id }: { id: string },
    quantities: [Product, string][],
    note: string | null = null,
  ): Test => person.post(`/transfers/${id}/receipt`, { items: toItems(quantities), note });
  const approve = (person: Visitor, { id }: { id: string }): Test =>
    person.post(`/transfers/${id}/approval`);
  const refuse = (person: Visitor, { id }: { id: string }, step: string): Test =>
    person.post(`/transfers/${id}/${step}`, { reason: 'Not needed' });

  async function saved(test: Test, status = 200): Promise<TransferDetails> {
    return transferDetailsSchema.parse((await test.expect(status)).body);
  }

  async function stockOf({ owner }: Business, { id }: Product): Promise<StockItem> {
    return stockItemSchema.parse((await owner.get(`/stock/products/${id}`).expect(200)).body);
  }

  async function quantityAt(business: Business, product: Product, location: Location) {
    const { balances } = await stockOf(business, product);
    return balances.find(({ locationId }) => locationId === location.id)?.quantity ?? '0';
  }

  const needApproval = ({ owner }: Business): Test =>
    owner.put('/company/settings', { transfersNeedApproval: true }).expect(200);

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('moves stock without counting it twice', async () => {
    const business = await createBusiness();
    const { owner, warehouse, shop, rice, sugar } = business;

    const asked = await saved(
      ask(business, [
        [rice, '4'],
        [sugar, '2.5'],
      ]),
      201,
    );
    expect(asked).toMatchObject({ reference: 'TR-1', status: 'APPROVED', productCount: 2 });
    expect(asked.actions).toEqual(['SEND', 'CANCEL']);
    expect(await quantityAt(business, rice, warehouse)).toBe('10');

    const sent = await saved(
      send(owner, asked, [
        [rice, '3'],
        [sugar, '2.5'],
      ]),
    );
    expect(sent.status).toBe('IN_TRANSIT');
    expect(sent.actions).toEqual(['RECEIVE']);
    expect(await stockOf(business, rice)).toMatchObject({ quantity: '7', inTransit: '3' });
    expect(await quantityAt(business, rice, shop)).toBe('0');

    const received = await saved(
      receive(owner, asked, [
        [rice, '3'],
        [sugar, '2.5'],
      ]),
    );
    expect(received.actions).toEqual([]);
    expect(received.events.map(({ status }) => status)).toEqual([
      'APPROVED',
      'IN_TRANSIT',
      'RECEIVED',
    ]);
    expect(await stockOf(business, rice)).toMatchObject({ quantity: '10', inTransit: '0' });
    expect(await quantityAt(business, rice, warehouse)).toBe('7');
    expect(await quantityAt(business, rice, shop)).toBe('3');
    expect(await quantityAt(business, sugar, shop)).toBe('2.5');

    const { items } = stockMovementPageSchema.parse(
      (await owner.get(`/stock/movements?productId=${rice.id}`).expect(200)).body,
    );
    expect(
      items.map(({ quantityChange, transaction }) => [quantityChange, transaction.type]),
    ).toEqual([
      ['3', 'TRANSFER_IN'],
      ['-3', 'TRANSFER_OUT'],
      ['10', 'STOCK_IN'],
    ]);
    expect(items[0]?.transaction).toMatchObject({
      reference: 'TR-1',
      document: { type: 'TRANSFER', id: asked.id },
    });
  });

  it('records what is missing, and adds only what arrived', async () => {
    const business = await createBusiness();
    const { owner, shop, rice, sugar } = business;
    const transfer = await saved(
      ask(business, [
        [rice, '4'],
        [sugar, '1'],
      ]),
      201,
    );
    await saved(
      send(owner, transfer, [
        [rice, '4'],
        [sugar, '0'],
      ]),
    );
    const arrived: [Product, string][] = [
      [rice, '3.5'],
      [sugar, '0'],
    ];
    const withoutReason = await receive(owner, transfer, arrived).expect(422);
    expect(fieldErrors(withoutReason)).toEqual([
      { path: 'note', message: validationMessages.required },
    ]);

    const { items, events } = await saved(receive(owner, transfer, arrived, 'A bag broke'));
    expect(items).toMatchObject([
      {
        requestedQuantity: '4',
        sentQuantity: '4',
        receivedQuantity: '3.5',
        missingQuantity: '0.5',
      },
      { requestedQuantity: '1', sentQuantity: '0', receivedQuantity: '0', missingQuantity: '0' },
    ]);
    expect(events.at(-1)?.note).toBe('A bag broke');
    expect(await quantityAt(business, rice, shop)).toBe('3.5');
    expect(await stockOf(business, rice)).toMatchObject({ quantity: '9.5', inTransit: '0' });
  });

  it('accepts a transfer that was lost completely', async () => {
    const business = await createBusiness();
    const { owner, rice } = business;
    const transfer = await saved(ask(business, [[rice, '4']]), 201);
    await saved(send(owner, transfer, [[rice, '4']]));
    const received = await saved(receive(owner, transfer, [[rice, '0']], 'Stolen'));
    expect(received.status).toBe('RECEIVED');
    expect(await stockOf(business, rice)).toMatchObject({ quantity: '6', inTransit: '0' });
  });

  describe('checks', () => {
    it('refuses a request that cannot be right', async () => {
      const business = await createBusiness();
      const { owner, warehouse, rice, sugar } = business;

      const samePlace = await ask(business, [[rice, '1']], { toLocationId: warehouse.id });
      expect(fieldErrors(samePlace)).toEqual([
        { path: 'toLocationId', message: validationMessages.sameLocation },
      ]);
      await ask(business, []).expect(422);
      await ask(business, [[rice, '0']]).expect(422);
      const twice: [Product, string][] = [
        [rice, '1'],
        [rice, '2'],
      ];
      await ask(business, twice).expect(422);
      const tooMuch = await ask(business, [
        [rice, '10'],
        [sugar, '5.501'],
      ]).expect(422);
      expect(fieldErrors(tooMuch)).toEqual([
        { path: 'items.1.quantity', message: validationMessages.notEnoughStock },
      ]);

      const list = transferPageSchema.parse((await owner.get('/transfers').expect(200)).body);
      expect(list.total).toBe(0);
    });

    it('refuses quantities above what was asked or sent', async () => {
      const business = await createBusiness();
      const { owner, rice, sugar } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);

      expect(fieldErrors(await send(owner, transfer, [[rice, '4.001']]).expect(422))).toEqual([
        { path: 'items.0.quantity', message: validationMessages.quantityAboveRequested },
      ]);
      expect(fieldErrors(await send(owner, transfer, [[rice, '0']]).expect(422))).toEqual([
        { path: 'items.0.quantity', message: validationMessages.nothingToSend },
      ]);
      await send(owner, transfer, [[sugar, '1']]).expect(422);
      await send(owner, transfer, [
        [rice, '1'],
        [sugar, '1'],
      ]).expect(422);

      await saved(send(owner, transfer, [[rice, '3']]));
      expect(fieldErrors(await receive(owner, transfer, [[rice, '4']]).expect(422))).toEqual([
        { path: 'items.0.quantity', message: validationMessages.quantityAboveSent },
      ]);
      expect(await stockOf(business, rice)).toMatchObject({ quantity: '7', inTransit: '3' });
    });

    it('refuses steps in the wrong order', async () => {
      const business = await createBusiness();
      const { owner, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);

      for (const step of [
        receive(owner, transfer, [[rice, '4']]),
        approve(owner, transfer),
        refuse(owner, transfer, 'rejection'),
      ]) {
        expect(errorCode(await step.expect(409))).toBe('TRANSFER_CHANGED');
      }
      await saved(send(owner, transfer, [[rice, '4']]));
      await send(owner, transfer, [[rice, '4']]).expect(409);
      await refuse(owner, transfer, 'cancellation').expect(409);
      await saved(receive(owner, transfer, [[rice, '4']]));
      await receive(owner, transfer, [[rice, '4']]).expect(409);
      expect((await stockOf(business, rice)).quantity).toBe('10');

      const other = await saved(ask(business, [[rice, '1']]), 201);
      expect((await saved(refuse(owner, other, 'cancellation'))).status).toBe('CANCELLED');
      await send(owner, other, [[rice, '1']]).expect(409);
    });

    it('does not undo one end of a transfer from the stock history', async () => {
      const business = await createBusiness();
      const { owner, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);
      await saved(send(owner, transfer, [[rice, '4']]));
      const entry = await prisma.stockTransaction.findFirstOrThrow({
        where: { transferId: transfer.id },
      });
      await owner
        .post(`/stock/transactions/${entry.id}/reversal`, {
          requestKey: randomUUID(),
          reason: 'Mistake',
        })
        .expect(404);
      expect(await stockOf(business, rice)).toMatchObject({ quantity: '6', inTransit: '4' });
    });

    it('keeps a location in use while it has open transfers', async () => {
      const business = await createBusiness();
      const { owner, shop, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);
      const close = () =>
        owner.put(`/locations/${shop.id}`, {
          ...locationInput,
          code: shop.code,
          status: 'INACTIVE',
        });
      expect(errorCode(await close().expect(409))).toBe('LOCATION_HAS_TRANSFERS');
      await saved(refuse(owner, transfer, 'cancellation'));
      await close().expect(200);
      expect(errorCode(await ask(business, [[rice, '1']]).expect(409))).toBe('STOCK_NOT_IN_USE');
    });

    it('receives a product that was taken out of use on the way', async () => {
      const business = await createBusiness();
      const { owner, shop, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);
      await saved(send(owner, transfer, [[rice, '4']]));
      await owner
        .put(`/products/${rice.id}`, { ...productInput, sku: 'RICE', status: 'INACTIVE' })
        .expect(200);
      await saved(receive(owner, transfer, [[rice, '4']]));
      expect(await quantityAt(business, rice, shop)).toBe('4');
    });
  });

  describe('requests at the same time', () => {
    it('saves the same request once', async () => {
      const business = await createBusiness();
      const { rice } = business;
      const requestKey = randomUUID();
      const [first, second] = await Promise.all([
        saved(ask(business, [[rice, '4']], { requestKey }), 201),
        saved(ask(business, [[rice, '4']], { requestKey }), 201),
      ]);
      expect(second.id).toBe(first.id);
      const reused = await ask(business, [[rice, '5']], { requestKey }).expect(409);
      expect(errorCode(reused)).toBe('REQUEST_KEY_REUSED');
    });

    it('gives each transfer its own number', async () => {
      const business = await createBusiness();
      const transfers = await Promise.all(
        Array.from({ length: 6 }, () => saved(ask(business, [[business.rice, '1']]), 201)),
      );
      expect(transfers.map(({ reference }) => reference).sort()).toEqual([
        'TR-1',
        'TR-2',
        'TR-3',
        'TR-4',
        'TR-5',
        'TR-6',
      ]);
    });

    it('sends and receives once', async () => {
      const business = await createBusiness();
      const { owner, shop, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);
      const statuses = async (tests: Test[]) =>
        (await Promise.all(tests)).map(({ status }) => status).sort();

      const sending = [1, 2, 3].map(() => send(owner, transfer, [[rice, '4']]));
      expect(await statuses(sending)).toEqual([200, 409, 409]);
      const receiving = [1, 2, 3].map(() => receive(owner, transfer, [[rice, '4']]));
      expect(await statuses(receiving)).toEqual([200, 409, 409]);
      expect(await stockOf(business, rice)).toMatchObject({ quantity: '10', inTransit: '0' });
      expect(await quantityAt(business, rice, shop)).toBe('4');
    });

    it('either sends or cancels', async () => {
      const business = await createBusiness();
      const { owner, rice } = business;
      const transfer = await saved(ask(business, [[rice, '4']]), 201);
      const [sending, cancelling] = await Promise.all([
        send(owner, transfer, [[rice, '4']]),
        refuse(owner, transfer, 'cancellation'),
      ]);
      expect([sending.status, cancelling.status].sort()).toEqual([200, 409]);
      const isSent = sending.status === 200;
      expect((await stockOf(business, rice)).quantity).toBe(isSent ? '6' : '10');
    });

    it('never sends the same stock with two transfers', async () => {
      const business = await createBusiness();
      const { owner, rice } = business;
      const transfers = await Promise.all(
        [1, 2, 3].map(() => saved(ask(business, [[rice, '6']]), 201)),
      );
      const sent = await Promise.all(
        transfers.map((transfer) => send(owner, transfer, [[rice, '6']])),
      );
      expect(sent.filter(({ status }) => status === 200)).toHaveLength(1);
      expect(await stockOf(business, rice)).toMatchObject({ quantity: '4', inTransit: '6' });
    });
  });

  describe('approval', () => {
    it('is needed only for Employees, and only when the company asks for it', async () => {
      const business = await createBusiness();
      const { rice, shop, warehouse } = business;
      const employee = await staff(business, 'EMPLOYEE', shop);
      const manager = await staff(business, 'MANAGER', warehouse);
      const one: [Product, string][] = [[rice, '1']];

      expect((await saved(ask(business, one, { person: employee }), 201)).status).toBe('APPROVED');
      await needApproval(business);
      expect((await saved(ask(business, one, { person: manager }), 201)).status).toBe('APPROVED');
      const waiting = await saved(ask(business, one, { person: employee }), 201);
      expect(waiting).toMatchObject({ status: 'PENDING_APPROVAL', actions: ['CANCEL'] });

      await approve(employee, waiting).expect(403);
      await send(manager, waiting, one).expect(409);
      expect((await saved(approve(manager, waiting))).status).toBe('APPROVED');
      await saved(send(manager, waiting, one));
      expect((await saved(receive(employee, waiting, one))).status).toBe('RECEIVED');
    });

    it('can be refused, with a reason', async () => {
      const business = await createBusiness();
      const { rice, shop, owner } = business;
      await needApproval(business);
      const employee = await staff(business, 'EMPLOYEE', shop);
      const waiting = await saved(ask(business, [[rice, '1']], { person: employee }), 201);
      await owner.post(`/transfers/${waiting.id}/rejection`, { reason: ' ' }).expect(422);
      const rejected = await saved(refuse(owner, waiting, 'rejection'));
      expect(rejected).toMatchObject({ status: 'REJECTED', actions: [] });
      expect(rejected.events.at(-1)?.note).toBe('Not needed');
      await approve(owner, waiting).expect(409);
    });

    it('is a setting that only Owners change', async () => {
      const business = await createBusiness();
      const manager = await staff(business, 'MANAGER', business.shop);
      await manager.put('/company/settings', { transfersNeedApproval: true }).expect(403);
      await needApproval(business);
      expect((await manager.get('/company').expect(200)).body).toMatchObject({
        transfersNeedApproval: true,
      });
    });
  });

  describe('access', () => {
    it('keeps companies apart', async () => {
      const mine = await createBusiness();
      const other = await createBusiness();
      const transfer = await saved(ask(other, [[other.rice, '4']]), 201);
      const { owner } = mine;

      await owner.get(`/transfers/${transfer.id}`).expect(404);
      await send(owner, transfer, [[other.rice, '4']]).expect(404);
      await refuse(owner, transfer, 'cancellation').expect(404);
      await approve(owner, transfer).expect(404);
      await ask(mine, [[mine.rice, '1']], { toLocationId: other.shop.id }).expect(404);
      await ask(mine, [[other.rice, '1']]).expect(404);
      const list = transferPageSchema.parse((await owner.get('/transfers').expect(200)).body);
      expect(list.total).toBe(0);
      const places = transferLocationListSchema.parse(
        (await owner.get('/transfers/locations').expect(200)).body,
      );
      expect(places.map(({ id }) => id).sort()).toEqual([mine.shop.id, mine.warehouse.id].sort());
    });

    it('lets each end do only its own part', async () => {
      const business = await createBusiness();
      const { owner, warehouse, shop, rice } = business;
      const elsewhere = await createLocation(owner, 'SHOP-2');
      const sender = await staff(business, 'EMPLOYEE', warehouse);
      const receiver = await staff(business, 'EMPLOYEE', shop);
      const stranger = await staff(business, 'MANAGER', elsewhere);
      const four: [Product, string][] = [[rice, '4']];

      await ask(business, four, { person: stranger }).expect(403);
      const places = transferLocationListSchema.parse(
        (await receiver.get('/transfers/locations').expect(200)).body,
      );
      expect(places.filter(({ isYours }) => isYours).map(({ id }) => id)).toEqual([shop.id]);
      expect(places).toHaveLength(3);

      const transfer = await saved(ask(business, four, { person: receiver }), 201);
      await stranger.get(`/transfers/${transfer.id}`).expect(404);
      await refuse(stranger, transfer, 'cancellation').expect(404);
      await send(receiver, transfer, four).expect(403);
      await refuse(sender, transfer, 'cancellation').expect(403);

      expect((await saved(send(sender, transfer, four))).actions).toEqual([]);
      await receive(sender, transfer, four).expect(403);
      expect((await saved(receiver.get(`/transfers/${transfer.id}`))).actions).toEqual(['RECEIVE']);
      const seen = stockItemSchema.parse(
        (await stranger.get(`/stock/products/${rice.id}`).expect(200)).body,
      );
      expect(seen).toMatchObject({ quantity: '0', inTransit: '0' });
      await saved(receive(receiver, transfer, four));
    });

    it('asks visitors to sign in', async () => {
      await new Visitor(app, inbox).get('/transfers').expect(401);
    });
  });

  it('lists transfers by status and location, with the newest first', async () => {
    const business = await createBusiness();
    const { owner, warehouse, shop, rice } = business;
    const second = await createLocation(owner, 'SHOP-2');
    const first = await saved(ask(business, [[rice, '1']]), 201);
    await saved(ask(business, [[rice, '1']], { toLocationId: second.id }), 201);
    await saved(send(owner, first, [[rice, '1']]));

    const references = async (query: string) =>
      transferPageSchema
        .parse((await owner.get(`/transfers?${query}`).expect(200)).body)
        .items.map(({ reference }) => reference);
    expect(await references('')).toEqual(['TR-2', 'TR-1']);
    expect(await references('status=IN_TRANSIT')).toEqual(['TR-1']);
    expect(await references(`locationId=${shop.id}`)).toEqual(['TR-1']);
    expect(await references(`locationId=${warehouse.id}`)).toEqual(['TR-2', 'TR-1']);

    const activity = activityPageSchema.parse((await owner.get('/activity').expect(200)).body);
    expect(activity.items[0]).toMatchObject({ action: 'transfer.sent', subject: 'TR-1' });
  });

  it('protects transfers in the database', async () => {
    const business = await createBusiness();
    const { rice, warehouse } = business;
    const { id } = await saved(ask(business, [[rice, '4']]), 201);
    const where = { transferId: id };

    await expect(prisma.stockTransfer.delete({ where: { id } })).rejects.toThrow('permanent');
    await expect(prisma.stockTransferItem.deleteMany({ where })).rejects.toThrow('permanent');
    await expect(
      prisma.stockTransferEvent.updateMany({ where, data: { note: 'Changed' } }),
    ).rejects.toThrow('permanent');
    await expect(
      prisma.stockTransferItem.updateMany({ where, data: { sentQuantity: '4.001' } }),
    ).rejects.toThrow('sent_within_requested');
    await expect(
      prisma.stockTransferItem.updateMany({ where, data: { receivedQuantity: '1' } }),
    ).rejects.toThrow('received_within_sent');
    await expect(
      prisma.stockTransfer.update({ where: { id }, data: { toLocationId: warehouse.id } }),
    ).rejects.toThrow('two_locations');
  });
});
