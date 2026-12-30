import { randomUUID } from 'node:crypto';
import {
  activityPageSchema,
  locationSchema,
  memberListSchema,
  productSchema,
  stockItemSchema,
  stockMovementPageSchema,
  stockPageSchema,
  stockTransactionSchema,
  type Location,
  type Product,
  type StockItem,
  type StockMovement,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Test } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { TestInbox } from './test-inbox.js';
import { errorCode, Visitor } from './visitor.js';

const locationInput = {
  name: 'Main shop',
  code: 'SHOP-1',
  type: 'SHOP',
  address: null,
  managerMembershipId: null,
  status: 'ACTIVE',
};

const productInput = {
  name: 'Rice',
  sku: 'RICE-1',
  barcode: null,
  categoryId: null,
  description: null,
  unit: 'kg',
  purchasePrice: '900',
  sellingPrice: '1200',
  minimumStock: '0',
  status: 'ACTIVE',
};

describe('stock', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  interface Shop {
    owner: Visitor;
    location: Location;
    product: Product;
  }

  async function createLocation(owner: Visitor, code: string): Promise<Location> {
    const response = await owner.post('/locations', { ...locationInput, code }).expect(201);
    return locationSchema.parse(response.body);
  }

  async function createProduct(owner: Visitor, sku: string): Promise<Product> {
    const response = await owner.post('/products', { ...productInput, sku, name: sku }).expect(201);
    return productSchema.parse(response.body);
  }

  /** A company with one location and one product. */
  async function createShop(): Promise<Shop> {
    const owner = await new Visitor(app, inbox).signUp();
    await owner.createCompany();
    return {
      owner,
      location: await createLocation(owner, 'SHOP-1'),
      product: await createProduct(owner, 'RICE-1'),
    };
  }

  async function addMember(
    { owner }: Shop,
    role: 'MANAGER' | 'EMPLOYEE',
    locationIds: string[],
  ): Promise<Visitor> {
    const member = await owner.addMember(new Visitor(app, inbox), role);
    const members = memberListSchema.parse((await owner.get('/members').expect(200)).body);
    const id = members.find(({ email }) => email === member.email)?.id ?? '';
    await owner.patch(`/members/${id}`, { locationIds }).expect(200);
    return member;
  }

  function entry({ location, product }: Omit<Shop, 'owner'>, type: string, quantity: string) {
    return {
      type,
      quantity,
      locationId: location.id,
      productId: product.id,
      reference: null,
      reason: 'Test',
      requestKey: randomUUID(),
    };
  }

  const stockIn = (shop: Shop, quantity: string, person = shop.owner): Test =>
    person.post('/stock/entries', entry(shop, 'STOCK_IN', quantity));
  const stockOut = (shop: Shop, quantity: string, person = shop.owner): Test =>
    person.post('/stock/entries', entry(shop, 'STOCK_OUT', quantity));
  const count = (shop: Shop, quantity: string, person = shop.owner): Test =>
    person.post('/stock/corrections', entry(shop, 'ADJUSTMENT', quantity));
  const open = (shop: Shop, quantity: string, person = shop.owner): Test =>
    person.post('/stock/corrections', entry(shop, 'OPENING_BALANCE', quantity));
  const reverse = (person: Visitor, transactionId: string): Test =>
    person.post(`/stock/transactions/${transactionId}/reversal`, {
      requestKey: randomUUID(),
      reason: 'Entered by mistake',
    });

  async function idOf(test: Test): Promise<string> {
    return stockTransactionSchema.parse((await test.expect(201)).body).id;
  }

  async function stockOf({ product, owner }: Shop, person = owner): Promise<StockItem> {
    const response = await person.get(`/stock/products/${product.id}`).expect(200);
    return stockItemSchema.parse(response.body);
  }

  async function movementsOf(person: Visitor, query = ''): Promise<StockMovement[]> {
    const response = await person.get(`/stock/movements?${query}`).expect(200);
    return stockMovementPageSchema.parse(response.body).items;
  }

  /** Adding up the ledger must give every balance, and each movement must follow the last. */
  async function expectLedgerToMatch({ location, product }: Shop): Promise<void> {
    const where = { locationId: location.id, productId: product.id };
    const { quantity } = await prisma.stockBalance.findFirstOrThrow({ where });
    const movements = await prisma.stockMovement.findMany({
      where,
      orderBy: [{ postedAt: 'asc' }, { id: 'asc' }],
    });
    let balance = quantity.times(0);
    for (const { quantityChange, balanceAfter } of movements) {
      balance = balance.plus(quantityChange);
      expect(balanceAfter.toFixed()).toBe(balance.toFixed());
    }
    expect(quantity.toFixed()).toBe(balance.toFixed());
  }

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('entries', () => {
    it('keeps the balance and the history exact', async () => {
      const shop = await createShop();
      await open(shop, '10.1').expect(201);
      await stockIn(shop, '0.2').expect(201);
      await stockOut(shop, '0.3').expect(201);
      await count(shop, '9.5').expect(201);

      expect(await stockOf(shop)).toMatchObject({
        quantity: '9.5',
        balances: [{ locationId: shop.location.id, quantity: '9.5' }],
      });
      const movements = await movementsOf(shop.owner);
      expect(
        movements.map(({ transaction, quantityChange, balanceAfter }) => [
          transaction.type,
          quantityChange,
          balanceAfter,
        ]),
      ).toEqual([
        ['ADJUSTMENT', '-0.5', '9.5'],
        ['STOCK_OUT', '-0.3', '10'],
        ['STOCK_IN', '0.2', '10.3'],
        ['OPENING_BALANCE', '10.1', '10.1'],
      ]);
      expect(movements[0]).toMatchObject({ postedBy: 'Test Person', locationName: 'Main shop' });
      await expectLedgerToMatch(shop);
    });

    it('never lets stock go below zero, and saves nothing when it would', async () => {
      const shop = await createShop();
      expect(errorCode(await stockOut(shop, '1').expect(409))).toBe('INSUFFICIENT_STOCK');
      expect((await stockOf(shop)).balances).toEqual([]);

      await stockIn(shop, '5').expect(201);
      expect(errorCode(await stockOut(shop, '5.001').expect(409))).toBe('INSUFFICIENT_STOCK');

      expect((await stockOf(shop)).quantity).toBe('5');
      expect(await movementsOf(shop.owner)).toHaveLength(1);
      await stockOut(shop, '5').expect(201);
      expect((await stockOf(shop)).quantity).toBe('0');
    });

    it('accepts opening stock only before any other entry', async () => {
      const shop = await createShop();
      await stockIn(shop, '5').expect(201);
      await stockOut(shop, '5').expect(201);

      expect(errorCode(await open(shop, '3').expect(409))).toBe('OPENING_STOCK_EXISTS');
    });

    it('refuses a count that changes nothing', async () => {
      const shop = await createShop();
      await stockIn(shop, '5').expect(201);

      expect(errorCode(await count(shop, '5.0').expect(409))).toBe('STOCK_UNCHANGED');
    });

    it.each([
      ['a quantity of zero', { quantity: '0.000' }],
      ['a negative quantity', { quantity: '-1' }],
      ['more than three decimals', { quantity: '1.0001' }],
      ['a number in place of text', { quantity: 1 }],
      ['no reason', { reason: ' ' }],
      ['a correction', { type: 'ADJUSTMENT' }],
      ['a reversal', { type: 'REVERSAL' }],
      ['no request key', { requestKey: undefined }],
    ])('refuses stock-in with %s', async (_case, change) => {
      const shop = await createShop();
      await shop.owner
        .post('/stock/entries', { ...entry(shop, 'STOCK_IN', '1'), ...change })
        .expect(422);
    });

    it('accepts no new stock for a product that is not in use, but lets it leave', async () => {
      const shop = await createShop();
      await stockIn(shop, '5').expect(201);
      await shop.owner
        .put(`/products/${shop.product.id}`, { ...productInput, status: 'INACTIVE' })
        .expect(200);

      expect(errorCode(await stockIn(shop, '1').expect(409))).toBe('STOCK_NOT_IN_USE');
      const listed = stockPageSchema.parse((await shop.owner.get('/stock/products')).body);
      expect(listed.items).toHaveLength(1);
      await stockOut(shop, '5').expect(201);
      expect(stockPageSchema.parse((await shop.owner.get('/stock/products')).body).total).toBe(0);
    });

    it('takes a location out of use only when it is empty', async () => {
      const shop = await createShop();
      const inactive = { ...locationInput, status: 'INACTIVE' };
      await stockIn(shop, '5').expect(201);

      const refused = await shop.owner.put(`/locations/${shop.location.id}`, inactive).expect(409);
      expect(errorCode(refused)).toBe('LOCATION_NOT_EMPTY');

      await stockOut(shop, '5').expect(201);
      await shop.owner.put(`/locations/${shop.location.id}`, inactive).expect(200);
      expect(errorCode(await stockIn(shop, '1').expect(409))).toBe('STOCK_NOT_IN_USE');
    });
  });

  describe('repeated requests', () => {
    it('saves the same request once, also when both arrive together', async () => {
      const shop = await createShop();
      const body = entry(shop, 'STOCK_IN', '5');

      const responses = await Promise.all([
        shop.owner.post('/stock/entries', body).expect(201),
        shop.owner.post('/stock/entries', body).expect(201),
      ]);
      const again = await shop.owner.post('/stock/entries', body).expect(201);

      expect(responses.map((response) => response.body as unknown)).toEqual([
        again.body,
        again.body,
      ]);
      expect((await stockOf(shop)).quantity).toBe('5');
    });

    it('refuses a request key that was used for something else', async () => {
      const shop = await createShop();
      const body = entry(shop, 'STOCK_IN', '5');
      await shop.owner.post('/stock/entries', body).expect(201);

      const reused = await shop.owner
        .post('/stock/entries', { ...body, quantity: '6' })
        .expect(409);

      expect(errorCode(reused)).toBe('REQUEST_KEY_REUSED');
      expect((await stockOf(shop)).quantity).toBe('5');
    });
  });

  describe('people saving at the same time', () => {
    it('sells the last items only once', async () => {
      const shop = await createShop();
      await stockIn(shop, '5').expect(201);

      const responses = await Promise.all(Array.from({ length: 12 }, () => stockOut(shop, '1')));

      const statuses = responses.map(({ status }) => status);
      expect(statuses.filter((status) => status === 201)).toHaveLength(5);
      expect(statuses.filter((status) => status === 409)).toHaveLength(7);
      expect((await stockOf(shop)).quantity).toBe('0');
      await expectLedgerToMatch(shop);
    });

    it('loses no entry, and allows one opening balance', async () => {
      const shop = await createShop();

      const openings = await Promise.all([open(shop, '10'), open(shop, '10'), open(shop, '10')]);
      expect(openings.map(({ status }) => status).toSorted()).toEqual([201, 409, 409]);

      const changes = await Promise.all(
        Array.from({ length: 12 }, (_, index) =>
          index % 2 === 0 ? stockIn(shop, '1.5') : stockOut(shop, '0.5'),
        ),
      );
      expect(changes.every(({ status }) => status === 201)).toBe(true);
      expect((await stockOf(shop)).quantity).toBe('16');
      await expectLedgerToMatch(shop);
    });

    it('never leaves stock at a location that is taken out of use', async () => {
      const shop = await createShop();
      await Promise.all([
        stockIn(shop, '1'),
        shop.owner.put(`/locations/${shop.location.id}`, { ...locationInput, status: 'INACTIVE' }),
      ]);

      const location = await prisma.stockLocation.findUniqueOrThrow({
        where: { id: shop.location.id },
        include: { stockBalances: true },
      });
      const hasStock = location.stockBalances.some(({ quantity }) => quantity.greaterThan(0));
      expect(hasStock).toBe(location.status === 'ACTIVE');
    });
  });

  describe('reversal', () => {
    it('posts the opposite once and keeps the original', async () => {
      const shop = await createShop();
      const id = await idOf(stockIn(shop, '5'));

      const results = await Promise.all([reverse(shop.owner, id), reverse(shop.owner, id)]);

      expect(results.map(({ status }) => status).toSorted()).toEqual([201, 409]);
      const refused = results.find(({ status }) => status === 409);
      expect(refused && errorCode(refused)).toBe('ALREADY_REVERSED');
      expect((await stockOf(shop)).quantity).toBe('0');
      const movements = await movementsOf(shop.owner);
      expect(
        movements.map(({ transaction, quantityChange }) => [
          transaction.type,
          quantityChange,
          transaction.isReversed,
        ]),
      ).toEqual([
        ['REVERSAL', '-5', false],
        ['STOCK_IN', '5', true],
      ]);
    });

    it('is refused when the stock has already left, or for another reversal', async () => {
      const shop = await createShop();
      const received = await idOf(stockIn(shop, '5'));
      const sent = await idOf(stockOut(shop, '1'));

      expect(errorCode(await reverse(shop.owner, received).expect(409))).toBe('INSUFFICIENT_STOCK');
      const reversal = await idOf(reverse(shop.owner, sent));
      await reverse(shop.owner, reversal).expect(404);
      expect((await stockOf(shop)).quantity).toBe('5');
    });
  });

  describe('access', () => {
    it('keeps companies apart', async () => {
      const [shopA, shopB] = await Promise.all([createShop(), createShop()]);
      const id = await idOf(stockIn(shopB, '5'));

      await stockIn({ ...shopA, location: shopB.location }, '1').expect(404);
      await stockIn({ ...shopA, product: shopB.product }, '1').expect(404);
      await count(shopB, '1', shopA.owner).expect(404);
      await reverse(shopA.owner, id).expect(404);
      await shopA.owner.get(`/stock/products/${shopB.product.id}`).expect(404);
      expect(await movementsOf(shopA.owner)).toEqual([]);
      expect(await movementsOf(shopA.owner, `productId=${shopB.product.id}`)).toEqual([]);
      expect(await movementsOf(shopA.owner, `locationId=${shopB.location.id}`)).toEqual([]);
      const list = await shopA.owner.get(`/stock/products?locationId=${shopB.location.id}`);
      expect(stockPageSchema.parse(list.body).items.map(({ balances }) => balances)).toEqual([[]]);
      expect((await stockOf(shopB)).quantity).toBe('5');
    });

    it('limits an Employee to stock-in and stock-out at their own locations', async () => {
      const shop = await createShop();
      const other = { ...shop, location: await createLocation(shop.owner, 'OTHER') };
      const employee = await addMember(shop, 'EMPLOYEE', [shop.location.id]);
      await stockIn(other, '7').expect(201);

      const id = await idOf(stockIn(shop, '5', employee));
      await stockOut(shop, '1', employee).expect(201);
      await stockIn(other, '1', employee).expect(404);
      await count(shop, '1', employee).expect(403);
      await open(shop, '1', employee).expect(403);
      await reverse(employee, id).expect(403);
      await employee.get('/activity').expect(403);

      expect((await stockOf(shop, employee)).quantity).toBe('4');
      expect((await stockOf(shop)).quantity).toBe('11');
      expect(await movementsOf(employee)).toHaveLength(2);
      expect(await movementsOf(shop.owner)).toHaveLength(3);
    });

    it('lets a Manager correct and reverse only at their own locations', async () => {
      const shop = await createShop();
      const other = { ...shop, location: await createLocation(shop.owner, 'OTHER') };
      const manager = await addMember(shop, 'MANAGER', [shop.location.id]);
      const elsewhere = await idOf(stockIn(other, '7'));

      await open(shop, '5', manager).expect(201);
      await reverse(manager, await idOf(count(shop, '4', manager))).expect(201);
      await count(other, '1', manager).expect(404);
      await reverse(manager, elsewhere).expect(404);
      await manager.get('/activity').expect(403);
    });

    it('asks visitors to sign in', async () => {
      const visitor = new Visitor(app, inbox);
      await visitor.get('/stock/products').expect(401);
      await visitor.get('/stock/movements').expect(401);
      await visitor.post('/stock/entries', {}).expect(401);
      await visitor.get('/activity').expect(401);
    });
  });

  it('refuses to change or delete posted history in the database', async () => {
    const shop = await createShop();
    const id = await idOf(stockIn(shop, '5'));
    const where = { transactionId: id };

    await expect(
      prisma.stockMovement.updateMany({ where, data: { balanceAfter: 1 } }),
    ).rejects.toThrow('permanent');
    await expect(prisma.stockMovement.deleteMany({ where })).rejects.toThrow('permanent');
    await expect(
      prisma.stockTransaction.updateMany({ where: { id }, data: { reason: 'Changed' } }),
    ).rejects.toThrow('permanent');
    await expect(
      prisma.stockBalance.updateMany({
        where: { locationId: shop.location.id },
        data: { quantity: -1 },
      }),
    ).rejects.toThrow();
  });

  it('shows the activity of one company to its Owner', async () => {
    const [shop, other] = await Promise.all([createShop(), createShop()]);
    await stockIn(shop, '5').expect(201);
    await stockIn(other, '5').expect(201);

    const response = await shop.owner.get('/activity').expect(200);

    const { items, total } = activityPageSchema.parse(response.body);
    expect(items.map(({ action, subject }) => [action, subject])).toEqual([
      ['stock.recorded', 'RICE-1'],
      ['product.created', 'RICE-1'],
      ['location.created', 'Main shop'],
      ['company.created', 'Kigali Traders'],
    ]);
    expect(total).toBe(4);
  });
});
