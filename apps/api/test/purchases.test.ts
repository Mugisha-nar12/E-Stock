import { randomUUID } from 'node:crypto';
import {
  activityPageSchema,
  stockMovementPageSchema,
  tradePageSchema,
  validationMessages,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { addStaff, contactInput, productInput } from './shop.js';
import { TestInbox } from './test-inbox.js';
import {
  buy,
  cancel,
  createBusiness,
  fieldErrors,
  purchasePriceOf,
  quantityAt,
  saved,
  sell,
  today,
} from './trading.js';
import { errorCode, Visitor } from './visitor.js';

describe('purchases', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const start = () => createBusiness(app, inbox);

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('add their products to the stock, with exact totals', async () => {
    const business = await start();
    const { owner, shop, warehouse, rice, sugar, supplier } = business;
    const purchase = await saved(
      buy(
        business,
        [
          [rice, '10.5', '950.25'],
          [sugar, '3', '0.335'],
        ],
        { contactId: supplier.id, invoiceNumber: 'INV-7', note: 'By truck' },
      ),
    );
    expect(purchase).toMatchObject({
      reference: 'PU-1',
      status: 'CONFIRMED',
      contact: { name: 'Kigali Wholesale' },
      location: { id: shop.id },
      date: today,
      invoiceNumber: 'INV-7',
      note: 'By truck',
      // 9977.625 and 1.005 are rounded for each line, and the total adds the rounded lines.
      total: '9978.64',
      items: [
        { quantity: '10.5', unitPrice: '950.25', lineTotal: '9977.63' },
        { quantity: '3', unitPrice: '0.335', lineTotal: '1.01' },
      ],
      cancellation: null,
      canCancel: true,
    });
    expect(await quantityAt(business, rice, shop)).toBe('10.5');
    expect(await quantityAt(business, rice, warehouse)).toBe('0');
    expect(await purchasePriceOf(business, rice)).toBe('950.25');

    const movements = stockMovementPageSchema.parse(
      (await owner.get(`/stock/movements?productId=${rice.id}`).expect(200)).body,
    );
    expect(movements.items[0]).toMatchObject({
      quantityChange: '10.5',
      transaction: {
        type: 'PURCHASE',
        reference: 'PU-1',
        document: { type: 'PURCHASE', id: purchase.id },
      },
    });
    const activity = activityPageSchema.parse((await owner.get('/activity').expect(200)).body);
    expect(activity.items[0]).toMatchObject({ action: 'purchase.confirmed', subject: 'PU-1' });
  });

  it('value the stock at the newest price, also when an old invoice is entered late', async () => {
    const business = await start();
    const { rice } = business;
    await saved(buy(business, [[rice, '1', '1000']], { date: '2026-03-02' }));
    await saved(buy(business, [[rice, '1', '700']], { date: '2026-03-01' }));
    expect(await purchasePriceOf(business, rice)).toBe('1000');
    await saved(buy(business, [[rice, '1', '1100']], { date: '2026-03-02' }));
    expect(await purchasePriceOf(business, rice)).toBe('1100');
  });

  describe('when cancelled', () => {
    it('take their stock out again and give back the earlier price', async () => {
      const business = await start();
      const { owner, shop, rice } = business;
      const purchase = await saved(buy(business, [[rice, '4', '1000']]));
      const cancelled = await saved(cancel(owner, 'purchases', purchase), 200);
      expect(cancelled).toMatchObject({
        status: 'CANCELLED',
        canCancel: false,
        cancellation: { reason: 'Wrong product', cancelledBy: 'Test Person' },
      });
      expect(await quantityAt(business, rice, shop)).toBe('0');
      expect(await purchasePriceOf(business, rice)).toBe('900');

      const { items } = stockMovementPageSchema.parse(
        (await owner.get(`/stock/movements?productId=${rice.id}`).expect(200)).body,
      );
      expect(items.map(({ quantityChange }) => quantityChange)).toEqual(['-4', '4']);
      expect(items[0]?.transaction).toMatchObject({
        type: 'REVERSAL',
        reference: 'PU-1',
        document: { type: 'PURCHASE', id: purchase.id },
      });
      expect(items[1]?.transaction.isReversed).toBe(true);
    });

    it('keep a price that changed since', async () => {
      const business = await start();
      const { owner, rice } = business;
      const first = await saved(buy(business, [[rice, '4', '1000']]));
      await saved(buy(business, [[rice, '4', '1100']]));
      await saved(cancel(owner, 'purchases', first), 200);
      expect(await purchasePriceOf(business, rice)).toBe('1100');
    });

    it('are refused when the stock has already left', async () => {
      const business = await start();
      const { owner, shop, rice, sugar } = business;
      const purchase = await saved(
        buy(business, [
          [rice, '4', '1000'],
          [sugar, '4', '1000'],
        ]),
      );
      await saved(sell(business, [[sugar, '1', '1200']]));
      const refused = await cancel(owner, 'purchases', purchase).expect(409);
      expect(errorCode(refused)).toBe('PURCHASE_STOCK_USED');
      expect(await quantityAt(business, rice, shop)).toBe('4');
      expect(await purchasePriceOf(business, rice)).toBe('1000');
      expect((await saved(owner.get(`/purchases/${purchase.id}`), 200)).status).toBe('CONFIRMED');
    });

    it('happen once, however often it is asked', async () => {
      const business = await start();
      const { owner, shop, rice } = business;
      const purchase = await saved(buy(business, [[rice, '4', '1000']]));
      await saved(buy(business, [[rice, '10', '1000']]));
      const responses = await Promise.all(
        Array.from({ length: 4 }, () => cancel(owner, 'purchases', purchase)),
      );
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409, 409, 409]);
      expect(errorCode(await cancel(owner, 'purchases', purchase))).toBe('ALREADY_CANCELLED');
      expect(await quantityAt(business, rice, shop)).toBe('10');
    });

    it('cannot be undone through the stock entry instead', async () => {
      const business = await start();
      const { owner, rice } = business;
      await saved(buy(business, [[rice, '4', '1000']]));
      const { items } = stockMovementPageSchema.parse(
        (await owner.get('/stock/movements').expect(200)).body,
      );
      await owner
        .post(`/stock/transactions/${items[0]?.transaction.id ?? ''}/reversal`, {
          requestKey: randomUUID(),
          reason: 'Test',
        })
        .expect(404);
    });
  });

  it('are saved once when the same request arrives again', async () => {
    const business = await start();
    const { rice, shop } = business;
    const requestKey = randomUUID();
    const items = [[rice, '4', '1000']] as [typeof rice, string, string][];
    const responses = await Promise.all(
      Array.from({ length: 4 }, () => saved(buy(business, items, { requestKey }))),
    );
    expect(new Set(responses.map(({ id }) => id)).size).toBe(1);
    expect(await quantityAt(business, rice, shop)).toBe('4');
    const changed = await buy(business, [[rice, '5', '1000']], { requestKey }).expect(409);
    expect(errorCode(changed)).toBe('REQUEST_KEY_REUSED');
  });

  it('accept an invoice of a supplier once', async () => {
    const business = await start();
    const { owner, rice, supplier } = business;
    const invoice = { contactId: supplier.id, invoiceNumber: 'INV-7' };
    const first = await saved(buy(business, [[rice, '4', '1000']], invoice));
    const again = await buy(business, [[rice, '4', '1000']], invoice).expect(409);
    expect(errorCode(again)).toBe('INVOICE_ALREADY_RECORDED');
    await saved(cancel(owner, 'purchases', first), 200);
    expect((await saved(buy(business, [[rice, '4', '1000']], invoice))).reference).toBe('PU-2');
  });

  it('get their own numbers and add up when many are saved at once', async () => {
    const business = await start();
    const { rice, sugar, shop } = business;
    const purchases = await Promise.all(
      Array.from({ length: 6 }, (_, index) => {
        const items: [typeof rice, string, string][] = [
          [rice, '1.5', '1000'],
          [sugar, '1', '1000'],
        ];
        return saved(buy(business, index % 2 ? items : items.toReversed()));
      }),
    );
    expect(purchases.map(({ reference }) => reference).sort()).toEqual(
      [1, 2, 3, 4, 5, 6].map((number) => `PU-${String(number)}`),
    );
    expect(await quantityAt(business, rice, shop)).toBe('9');
  });

  it('refuse what is not valid, beside the field', async () => {
    const business = await start();
    const { owner, rice, sugar, supplier } = business;
    const problem = async (test: ReturnType<typeof buy>) => fieldErrors(await test.expect(422));

    expect(await problem(buy(business, [[rice, '1', '1']], { date: '2999-01-01' }))).toEqual([
      { path: 'date', message: validationMessages.dateInFuture },
    ]);
    await problem(buy(business, [[rice, '1', '1']], { date: '2026-02-30' }));
    await problem(buy(business, []));
    await problem(buy(business, [[rice, '0', '1']]));
    await problem(buy(business, [[rice, '1', '-1']]));
    expect(
      await problem(
        buy(business, [
          [rice, '1', '1'],
          [rice, '1', '1'],
        ]),
      ),
    ).toEqual([{ path: 'items', message: validationMessages.duplicateProduct }]);
    expect(
      await problem(
        buy(business, [
          [rice, '1', '1'],
          [sugar, '999999999999', '99999'],
        ]),
      ),
    ).toEqual([{ path: 'items.1.quantity', message: validationMessages.amountTooLarge }]);

    await owner.put(`/suppliers/${supplier.id}`, { ...contactInput, status: 'INACTIVE' });
    expect(await problem(buy(business, [[rice, '1', '1']], { contactId: supplier.id }))).toEqual([
      { path: 'contactId', message: validationMessages.notInUse },
    ]);
    await owner.put(`/products/${rice.id}`, { ...productInput, sku: 'RICE', status: 'INACTIVE' });
    expect(await problem(buy(business, [[rice, '1', '1']]))).toEqual([
      { path: 'items.0.quantity', message: validationMessages.notInUse },
    ]);
  });

  describe('access', () => {
    it('keeps companies apart', async () => {
      const [mine, other] = [await start(), await start()];
      const { owner, rice } = mine;
      const purchase = await saved(buy(other, [[other.rice, '4', '1000']]));
      await owner.get(`/purchases/${purchase.id}`).expect(404);
      await cancel(owner, 'purchases', purchase).expect(404);
      await buy(mine, [[rice, '1', '1']], { locationId: other.shop.id }).expect(404);
      await buy(mine, [[rice, '1', '1']], { contactId: other.supplier.id }).expect(404);
      await buy(mine, [[other.rice, '1', '1']]).expect(404);
      const list = tradePageSchema.parse((await owner.get('/purchases').expect(200)).body);
      expect(list.total).toBe(0);
      expect(await quantityAt(other, other.rice, other.shop)).toBe('4');
    });

    it('is only for Owners, and for Managers at their own locations', async () => {
      const business = await start();
      const { owner, rice, shop, warehouse } = business;
      const purchase = await saved(buy(business, [[rice, '4', '1000']]));
      const employee = await addStaff(owner, new Visitor(app, inbox), 'EMPLOYEE', [shop.id]);
      await employee.get('/purchases').expect(403);
      await employee.get(`/purchases/${purchase.id}`).expect(403);
      await buy(business, [[rice, '1', '1']], { person: employee }).expect(403);
      await cancel(employee, 'purchases', purchase).expect(403);

      const manager = await addStaff(owner, new Visitor(app, inbox), 'MANAGER', [warehouse.id]);
      await manager.get(`/purchases/${purchase.id}`).expect(404);
      await cancel(manager, 'purchases', purchase).expect(404);
      await buy(business, [[rice, '1', '1']], { person: manager }).expect(404);
      const own = await saved(
        buy(business, [[rice, '1', '1']], { person: manager, locationId: warehouse.id }),
      );
      const list = tradePageSchema.parse((await manager.get('/purchases').expect(200)).body);
      expect(list.items.map(({ id }) => id)).toEqual([own.id]);
      await saved(cancel(manager, 'purchases', own), 200);
      await new Visitor(app, inbox).get('/purchases').expect(401);
    });
  });

  it('are protected in the database', async () => {
    const business = await start();
    const { id } = await saved(buy(business, [[business.rice, '4', '1000']]));
    const where = { purchaseId: id };
    await expect(prisma.purchase.delete({ where: { id } })).rejects.toThrow('permanent');
    await expect(prisma.purchase.update({ where: { id }, data: { total: '1' } })).rejects.toThrow(
      'can only be cancelled',
    );
    await expect(
      prisma.purchase.update({ where: { id }, data: { status: 'CANCELLED' } }),
    ).rejects.toThrow('cancellation_is_complete');
    await expect(
      prisma.purchaseItem.updateMany({ where, data: { quantity: '5' } }),
    ).rejects.toThrow('permanent');
    await expect(prisma.purchaseItem.deleteMany({ where })).rejects.toThrow('permanent');
  });
});
