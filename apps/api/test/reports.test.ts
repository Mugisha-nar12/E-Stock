import { randomUUID } from 'node:crypto';
import {
  movementReportSchema,
  stockItemSchema,
  stockMovementPageSchema,
  stockPageSchema,
  stockReportSchema,
  stockSummarySchema,
  tradeProductReportSchema,
  tradeReportSchema,
  validationMessages,
  type Location,
  type Product,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './create-test-app.js';
import { addStaff, createProduct, productInput } from './shop.js';
import { TestInbox } from './test-inbox.js';
import {
  buy,
  cancel,
  createBusiness,
  fieldErrors,
  saved,
  sell,
  today,
  type Business,
} from './trading.js';
import { Visitor } from './visitor.js';

const TODAY = `from=${today}&to=${today}`;
const LONG_AGO = 'from=2020-01-01&to=2020-12-31';

describe('stock alerts and reports', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;

  const start = () => createBusiness(app, inbox);

  async function setMinimum({ owner }: Business, { id, sku }: Product, minimumStock: string) {
    const body = { ...productInput, sku, name: sku, minimumStock };
    await owner.put(`/products/${id}`, body).expect(200);
  }

  async function read<Result>(
    person: Visitor,
    path: string,
    schema: { parse: (body: unknown) => Result },
  ): Promise<Result> {
    return schema.parse((await person.get(path).expect(200)).body);
  }

  async function record(
    { owner }: Business,
    type: 'STOCK_IN' | 'STOCK_OUT',
    { id: productId }: Product,
    { id: locationId }: Location,
    quantity: string,
  ) {
    const body = { requestKey: randomUUID(), type, productId, locationId, quantity };
    return owner.post('/stock/entries', { ...body, reference: null, reason: 'Test' }).expect(201);
  }

  const alerts = async (person: Visitor, filters: string) => {
    const { items } = await read(person, `/stock/products?${filters}`, stockPageSchema);
    return items.map(({ product, alert }) => [product.name, alert]);
  };

  beforeAll(async () => {
    app = await createTestApp({ inbox });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('alerts', () => {
    it('mark products that reached their minimum or ran out', async () => {
      const business = await start();
      const { owner, shop, warehouse, rice, sugar } = business;
      await setMinimum(business, rice, '10');
      await record(business, 'STOCK_IN', rice, shop, '10.001');
      expect(await alerts(owner, '')).toEqual([
        ['RICE', null],
        ['SUGAR', 'OUT'],
      ]);

      await record(business, 'STOCK_OUT', rice, shop, '0.001');
      expect(await alerts(owner, 'alert=LOW')).toEqual([['RICE', 'LOW']]);
      expect(await alerts(owner, 'alert=OUT')).toEqual([['SUGAR', 'OUT']]);
      expect(await alerts(owner, 'alert=ANY')).toHaveLength(2);
      const one = await read(owner, `/stock/products/${rice.id}`, stockItemSchema);
      expect(one).toMatchObject({ alert: 'LOW', minimumStock: '10' });
      expect(await read(owner, '/stock/summary', stockSummarySchema)).toEqual({
        productCount: 2,
        lowCount: 1,
        outCount: 1,
        value: '9000.00',
      });

      // The minimum is compared with all shown locations together.
      await record(business, 'STOCK_IN', rice, warehouse, '5');
      expect(await alerts(owner, 'alert=LOW')).toEqual([]);
      expect(await alerts(owner, `alert=LOW&locationId=${shop.id}`)).toEqual([['RICE', 'LOW']]);

      const { id, sku } = sugar;
      await owner
        .put(`/products/${id}`, { ...productInput, sku, name: sku, status: 'INACTIVE' })
        .expect(200);
      expect(await alerts(owner, 'alert=ANY')).toEqual([]);
    });

    it('do not report a product at a location that never kept it', async () => {
      const business = await start();
      const { owner, shop, warehouse, rice } = business;
      await record(business, 'STOCK_IN', rice, warehouse, '5');
      expect(await alerts(owner, `alert=ANY&locationId=${shop.id}`)).toEqual([]);
      const employee = await addStaff(owner, new Visitor(app, inbox), 'EMPLOYEE', [shop.id]);
      expect(await alerts(employee, 'alert=ANY')).toEqual([]);

      await record(business, 'STOCK_IN', rice, shop, '1');
      await record(business, 'STOCK_OUT', rice, shop, '1');
      expect(await alerts(employee, 'alert=ANY')).toEqual([['RICE', 'OUT']]);
      expect(await read(employee, '/stock/summary', stockSummarySchema)).toEqual({
        productCount: 2,
        lowCount: 0,
        outCount: 1,
        value: null,
      });
      // Asking for a location where they do not work shows nothing of it.
      const other = await read(
        employee,
        `/stock/summary?locationId=${warehouse.id}`,
        stockSummarySchema,
      );
      expect(other).toMatchObject({ lowCount: 0, outCount: 0 });
      const { items } = await read(
        employee,
        `/stock/products?locationId=${warehouse.id}`,
        stockPageSchema,
      );
      expect(items.map(({ quantity }) => quantity)).toEqual(['0', '0']);
    });

    it('keep the stock list in pages', async () => {
      const business = await start();
      const { owner } = business;
      for (let number = 10; number < 30; number += 1) {
        await createProduct(owner, `ITEM-${String(number)}`);
      }
      const names = async (page: number) => {
        const result = await read(owner, `/stock/products?page=${String(page)}`, stockPageSchema);
        expect(result.total).toBe(22);
        return result.items.map(({ product }) => product.name);
      };
      expect(await names(1)).toHaveLength(20);
      expect(await names(2)).toEqual(['RICE', 'SUGAR']);
      expect(await names(9)).toEqual([]);
      const search = await read(owner, '/stock/products?search=item-1', stockPageSchema);
      expect(search.total).toBe(10);
      expect((await read(owner, '/stock/products?search=%25', stockPageSchema)).total).toBe(0);
    });
  });

  it('values the stock at purchase prices, and adds up the rounded lines', async () => {
    const business = await start();
    const { owner, shop, rice, sugar } = business;
    await saved(
      buy(business, [
        [rice, '2.5', '0.333'],
        [sugar, '3', '100.1255'],
      ]),
    );
    const report = await read(owner, '/reports/stock', stockReportSchema);
    // 2.5 × 0.333 = 0.8325 and 3 × 100.1255 = 300.3765.
    expect(report.rows.map(({ value }) => value)).toEqual(['0.83', '300.38']);
    expect(report).toMatchObject({ rowCount: 2, totalValue: '301.21' });
    expect((await read(owner, '/stock/summary', stockSummarySchema)).value).toBe('301.21');

    const { rows, totalValue } = await read(
      owner,
      `/reports/stock?search=ric&locationId=${shop.id}`,
      stockReportSchema,
    );
    expect(rows).toHaveLength(1);
    expect(totalValue).toBe('0.83');
    expect(await read(owner, '/reports/stock?alert=ANY', stockReportSchema)).toEqual({
      rows: [],
      rowCount: 0,
      totalValue: '0.00',
    });
  });

  it('explains the stock of each product by its movements', async () => {
    const business = await start();
    const { owner, shop, warehouse, rice } = business;
    await record(business, 'STOCK_IN', rice, shop, '10');
    await record(business, 'STOCK_OUT', rice, shop, '2.5');
    await record(business, 'STOCK_IN', rice, warehouse, '4');
    await saved(sell(business, [[rice, '1', '1200']]));

    const report = await read(owner, `/reports/movements?${TODAY}`, movementReportSchema);
    expect(report.rows).toEqual([
      {
        product: { id: rice.id, name: 'RICE', sku: 'RICE', unit: 'kg' },
        opening: '0',
        received: '14',
        left: '3.5',
        closing: '10.5',
      },
    ]);
    const { quantity } = await read(owner, `/stock/products/${rice.id}`, stockItemSchema);
    expect(report.rows[0]?.closing).toBe(quantity);

    const atShop = await read(
      owner,
      `/reports/movements?${TODAY}&locationId=${shop.id}`,
      movementReportSchema,
    );
    expect(atShop.rows[0]).toMatchObject({ received: '10', left: '3.5', closing: '6.5' });
    expect(
      (await read(owner, `/reports/movements?${LONG_AGO}`, movementReportSchema)).rows,
    ).toEqual([]);
    const later = await read(
      owner,
      '/reports/movements?from=2999-01-01&to=2999-01-31',
      movementReportSchema,
    );
    expect(later.rows[0]).toMatchObject({
      opening: '10.5',
      received: '0',
      left: '0',
      closing: '10.5',
    });

    const list = (days: string) =>
      read(owner, `/stock/movements?${days}`, stockMovementPageSchema).then(({ total }) => total);
    expect([await list(TODAY), await list(LONG_AGO), await list(`from=${today}`)]).toEqual([
      4, 0, 4,
    ]);
  });

  it('adds up purchases and sales, without the cancelled ones', async () => {
    const business = await start();
    const { owner, warehouse, rice, sugar, supplier } = business;
    await saved(
      buy(
        business,
        [
          [rice, '10', '900'],
          [sugar, '10', '500.5'],
        ],
        { contactId: supplier.id, invoiceNumber: 'INV-1' },
      ),
    );
    await saved(buy(business, [[rice, '5', '910']], { locationId: warehouse.id }));
    await saved(buy(business, [[rice, '1', '700']], { date: '2020-05-01' }));
    await saved(sell(business, [[rice, '2', '1200']]));
    await saved(
      sell(business, [
        [rice, '1.5', '1200'],
        [sugar, '1', '800'],
      ]),
    );
    const wrong = await saved(sell(business, [[rice, '3', '1200']]));
    await cancel(owner, 'sales', wrong).expect(200);

    const purchases = await read(owner, `/reports/purchases?${TODAY}`, tradeReportSchema);
    expect(purchases).toMatchObject({ rowCount: 2, total: '18555.00' });
    expect(purchases.rows[0]).toMatchObject({
      reference: 'PU-1',
      date: today,
      contactName: supplier.name,
      invoiceNumber: 'INV-1',
      total: '14005.00',
    });
    const old = await read(owner, `/reports/purchases?${LONG_AGO}`, tradeReportSchema);
    expect(old).toMatchObject({ rowCount: 1, total: '700.00' });
    const atWarehouse = await read(
      owner,
      `/reports/purchases?${TODAY}&locationId=${warehouse.id}`,
      tradeReportSchema,
    );
    expect(atWarehouse.total).toBe('4550.00');

    const sales = await read(owner, `/reports/sales?${TODAY}`, tradeReportSchema);
    expect(sales.rows.map(({ reference }) => reference)).toEqual(['SA-1', 'SA-2']);
    expect(sales.total).toBe('5000.00');
    const products = await read(
      owner,
      `/reports/sales/products?${TODAY}`,
      tradeProductReportSchema,
    );
    expect(products).toMatchObject({ rowCount: 2, total: sales.total });
    expect(products.rows).toMatchObject([
      { product: { name: 'RICE' }, quantity: '3.5', total: '4200.00' },
      { product: { name: 'SUGAR' }, quantity: '1', total: '800.00' },
    ]);
    const bought = await read(
      owner,
      `/reports/purchases/products?${TODAY}`,
      tradeProductReportSchema,
    );
    expect(bought.total).toBe(purchases.total);
  });

  it('show each person only their own company and locations', async () => {
    const business = await start();
    const { owner, shop, warehouse, rice } = business;
    await saved(buy(business, [[rice, '10', '900']]));
    await saved(buy(business, [[rice, '7', '900']], { locationId: warehouse.id }));
    await saved(sell(business, [[rice, '1', '1200']]));
    await saved(sell(business, [[rice, '2', '1200']], { locationId: warehouse.id }));

    const manager = await addStaff(owner, new Visitor(app, inbox), 'MANAGER', [shop.id]);
    const stranger = (await start()).owner;
    const totals = async (person: Visitor, filter = '') => ({
      stock: (await read(person, `/reports/stock?${filter}`, stockReportSchema)).totalValue,
      closing: (await read(person, `/reports/movements?${TODAY}${filter}`, movementReportSchema))
        .rows[0]?.closing,
      purchases: (await read(person, `/reports/purchases?${TODAY}${filter}`, tradeReportSchema))
        .total,
      sales: (
        await read(person, `/reports/sales/products?${TODAY}${filter}`, tradeProductReportSchema)
      ).total,
    });
    expect(await totals(owner)).toEqual({
      stock: '12600.00',
      closing: '14',
      purchases: '15300.00',
      sales: '3600.00',
    });
    expect(await totals(manager)).toEqual({
      stock: '8100.00',
      closing: '9',
      purchases: '9000.00',
      sales: '1200.00',
    });
    const nothing = {
      stock: '0.00',
      closing: undefined,
      purchases: '0.00',
      sales: '0.00',
    };
    expect(await totals(manager, `&locationId=${warehouse.id}`)).toEqual(nothing);
    expect(await totals(stranger)).toEqual(nothing);
    expect(await totals(stranger, `&locationId=${shop.id}`)).toEqual(nothing);

    const employee = await addStaff(owner, new Visitor(app, inbox), 'EMPLOYEE', [shop.id]);
    for (const path of [
      'stock',
      'movements',
      'purchases',
      'purchases/products',
      'sales',
      'sales/products',
    ]) {
      await employee.get(`/reports/${path}?${TODAY}`).expect(403);
      await new Visitor(app, inbox).get(`/reports/${path}?${TODAY}`).expect(401);
    }
  });

  it('refuse a period that ends before it starts, or that is not complete', async () => {
    const { owner } = await start();
    for (const path of ['/reports/sales', '/reports/movements', '/stock/movements']) {
      const response = await owner.get(`${path}?from=2026-02-01&to=2026-01-31`).expect(422);
      expect(fieldErrors(response)).toEqual([
        { path: 'to', message: validationMessages.periodOrder },
      ]);
    }
    await owner.get('/reports/sales?from=2026-02-30&to=2026-03-01').expect(422);
    await owner.get('/reports/sales?from=2026-02-01').expect(422);
  });
});
