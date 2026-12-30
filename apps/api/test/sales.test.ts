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
import { addStaff } from './shop.js';
import { TestInbox } from './test-inbox.js';
import {
  buy,
  cancel,
  createBusiness,
  fieldErrors,
  quantityAt,
  saved,
  sell,
  today,
  type Business,
} from './trading.js';
import { errorCode, Visitor } from './visitor.js';

describe('sales', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  /** The shop has 10 of each product, bought at 1000. */
  async function start(): Promise<Business> {
    const business = await createBusiness(app, inbox);
    await saved(
      buy(business, [
        [business.rice, '10', '1000'],
        [business.sugar, '10', '1000'],
      ]),
    );
    return business;
  }

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('take their products out of the stock, and remember what they cost', async () => {
    const business = await start();
    const { owner, shop, rice, sugar, customer } = business;
    const sale = await saved(
      sell(
        business,
        [
          [rice, '2.5', '1200'],
          [sugar, '1', '1150.5'],
        ],
        { contactId: customer.id },
      ),
    );
    expect(sale).toMatchObject({
      reference: 'SA-1',
      status: 'CONFIRMED',
      contact: { id: customer.id },
      date: today,
      total: '4150.50',
      canCancel: true,
    });
    expect(JSON.stringify(sale)).not.toContain('1000');
    expect(await quantityAt(business, rice, shop)).toBe('7.5');

    await saved(buy(business, [[rice, '1', '1300']]));
    const items = await prisma.saleItem.findMany({ where: { saleId: sale.id } });
    expect(items.map(({ unitCost }) => unitCost.toFixed())).toEqual(['1000', '1000']);

    const movements = stockMovementPageSchema.parse(
      (await owner.get('/stock/movements?type=SALE').expect(200)).body,
    );
    expect(movements.items[0]?.transaction).toMatchObject({
      reference: 'SA-1',
      document: { type: 'SALE', id: sale.id },
    });
    const activity = activityPageSchema.parse((await owner.get('/activity').expect(200)).body);
    expect(activity.items[1]).toMatchObject({ action: 'sale.confirmed', subject: 'SA-1' });
  });

  it('change nothing when one product is short', async () => {
    const business = await start();
    const { owner, shop, warehouse, rice, sugar } = business;
    const refused = await sell(business, [
      [rice, '2', '1200'],
      [sugar, '10.001', '1200'],
    ]).expect(422);
    expect(fieldErrors(refused)).toEqual([
      { path: 'items.1.quantity', message: validationMessages.notEnoughStock },
    ]);
    await sell(business, [[rice, '1', '1200']], { locationId: warehouse.id }).expect(422);
    expect(await quantityAt(business, rice, shop)).toBe('10');
    const list = tradePageSchema.parse((await owner.get('/sales').expect(200)).body);
    expect(list.total).toBe(0);
    expect((await saved(sell(business, [[rice, '10', '1200']]))).reference).toBe('SA-1');
  });

  it('never sell the same stock twice when they are saved at once', async () => {
    const business = await start();
    const { shop, rice, sugar } = business;
    const responses = await Promise.all(
      Array.from({ length: 6 }, (_, index) => {
        const items: [typeof rice, string, string][] = [
          [rice, '3', '1200'],
          [sugar, '1', '1200'],
        ];
        return sell(business, index % 2 ? items : items.toReversed());
      }),
    );
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 201, 201, 422, 422, 422]);
    expect(await quantityAt(business, rice, shop)).toBe('1');
    expect(await quantityAt(business, sugar, shop)).toBe('7');
  });

  it('are saved once when the last stock is sold by a double click', async () => {
    const business = await start();
    const { shop, rice } = business;
    const requestKey = randomUUID();
    const sales = await Promise.all(
      Array.from({ length: 4 }, () =>
        saved(sell(business, [[rice, '10', '1200']], { requestKey })),
      ),
    );
    expect(new Set(sales.map(({ id }) => id)).size).toBe(1);
    expect(await quantityAt(business, rice, shop)).toBe('0');
  });

  it('put the products back when they are cancelled, once', async () => {
    const business = await start();
    const { owner, shop, rice } = business;
    const sale = await saved(sell(business, [[rice, '4', '1200']]));
    const responses = await Promise.all([
      cancel(owner, 'sales', sale),
      cancel(owner, 'sales', sale),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await saved(owner.get(`/sales/${sale.id}`), 200)).toMatchObject({
      status: 'CANCELLED',
      total: '4800.00',
      cancellation: { reason: 'Wrong product' },
    });
    expect(await quantityAt(business, rice, shop)).toBe('10');
    await owner.post(`/sales/${sale.id}/cancellation`, { reason: ' ' }).expect(422);
  });

  it('are listed by date, status and location', async () => {
    const business = await start();
    const { owner, rice, shop, warehouse } = business;
    await saved(sell(business, [[rice, '1', '1200']]));
    await saved(sell(business, [[rice, '1', '1200']], { date: '2026-01-05' }));
    const third = await saved(sell(business, [[rice, '1', '1200']]));
    await saved(cancel(owner, 'sales', third), 200);

    const references = async (query: string) =>
      tradePageSchema
        .parse((await owner.get(`/sales?${query}`).expect(200)).body)
        .items.map(({ reference }) => reference);
    expect(await references('')).toEqual(['SA-3', 'SA-1', 'SA-2']);
    expect(await references('status=CONFIRMED')).toEqual(['SA-1', 'SA-2']);
    expect(await references(`locationId=${shop.id}`)).toHaveLength(3);
    expect(await references(`locationId=${warehouse.id}`)).toEqual([]);
  });

  describe('access', () => {
    it('keeps companies apart', async () => {
      const [mine, other] = [await start(), await start()];
      const { owner, rice } = mine;
      const sale = await saved(sell(other, [[other.rice, '1', '1200']]));
      await owner.get(`/sales/${sale.id}`).expect(404);
      await cancel(owner, 'sales', sale).expect(404);
      await sell(mine, [[rice, '1', '1']], { locationId: other.shop.id }).expect(404);
      await sell(mine, [[rice, '1', '1']], { contactId: other.customer.id }).expect(404);
      await sell(mine, [[other.rice, '1', '1']]).expect(404);
    });

    it('lets Employees sell at the usual price where they work, but not cancel', async () => {
      const business = await start();
      const { owner, rice, shop, warehouse } = business;
      const employee = await addStaff(owner, new Visitor(app, inbox), 'EMPLOYEE', [shop.id]);
      const cheaper = await sell(business, [[rice, '1', '1199']], { person: employee }).expect(422);
      expect(fieldErrors(cheaper)).toEqual([
        { path: 'items.0.unitPrice', message: validationMessages.priceNotAllowed },
      ]);
      const sale = await saved(sell(business, [[rice, '1', '1200.00']], { person: employee }));
      expect(sale.canCancel).toBe(false);
      await cancel(employee, 'sales', sale).expect(403);
      await saved(employee.get(`/sales/${sale.id}`), 200);

      const elsewhere = await addStaff(owner, new Visitor(app, inbox), 'MANAGER', [warehouse.id]);
      await elsewhere.get(`/sales/${sale.id}`).expect(404);
      await cancel(elsewhere, 'sales', sale).expect(404);
      await sell(business, [[rice, '1', '1200']], { person: elsewhere }).expect(404);
      const manager = await addStaff(owner, new Visitor(app, inbox), 'MANAGER', [shop.id]);
      await saved(sell(business, [[rice, '1', '1100']], { person: manager }));
      await saved(cancel(manager, 'sales', sale), 200);
      expect(errorCode(await cancel(manager, 'sales', sale))).toBe('ALREADY_CANCELLED');
      await new Visitor(app, inbox).get('/sales').expect(401);
    });
  });

  it('are protected in the database', async () => {
    const business = await start();
    const { id } = await saved(sell(business, [[business.rice, '4', '1200']]));
    const where = { saleId: id };
    await expect(prisma.sale.delete({ where: { id } })).rejects.toThrow('permanent');
    await expect(prisma.sale.update({ where: { id }, data: { total: '1' } })).rejects.toThrow(
      'can only be cancelled',
    );
    await expect(prisma.saleItem.updateMany({ where, data: { unitCost: '5' } })).rejects.toThrow(
      'permanent',
    );
    await expect(
      prisma.saleItem.create({
        data: {
          companyId: (await prisma.sale.findUniqueOrThrow({ where: { id } })).companyId,
          saleId: id,
          productId: business.sugar.id,
          position: 1,
          quantity: '2',
          unitPrice: '10',
          unitCost: '5',
          lineTotal: '21',
        },
      }),
    ).rejects.toThrow('line_total_is_exact');
  });
});
