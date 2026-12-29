import {
  categorySchema,
  locationListSchema,
  locationSchema,
  memberListSchema,
  productPageSchema,
  productSchema,
  type Location,
  type Member,
  type Product,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/database/prisma.service.js';
import { createTestApp } from './create-test-app.js';
import { TestInbox } from './test-inbox.js';
import { errorCode, Visitor } from './visitor.js';

const UNKNOWN_ID = '01900000-0000-7000-8000-000000000000';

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
  sellingPrice: '1200.50',
  minimumStock: '25.5',
  status: 'ACTIVE',
};

describe('locations, categories and products', () => {
  const inbox = new TestInbox();
  let app: NestExpressApplication;
  let prisma: PrismaService;

  async function createOwner(): Promise<Visitor> {
    const owner = await new Visitor(app, inbox).signUp();
    await owner.createCompany();
    return owner;
  }

  function addMember(owner: Visitor, role: 'MANAGER' | 'EMPLOYEE'): Promise<Visitor> {
    return owner.addMember(new Visitor(app, inbox), role);
  }

  async function memberOf(owner: Visitor, email: string): Promise<Member> {
    const members = memberListSchema.parse((await owner.get('/members').expect(200)).body);
    const member = members.find((candidate) => candidate.email === email);
    if (!member) {
      throw new Error(`${email} is not a member.`);
    }
    return member;
  }

  async function createLocation(owner: Visitor, code: string): Promise<Location> {
    const response = await owner.post('/locations', { ...locationInput, code }).expect(201);
    return locationSchema.parse(response.body);
  }

  async function locationCodes(person: Visitor): Promise<string[]> {
    const response = await person.get('/locations').expect(200);
    return locationListSchema.parse(response.body).map(({ code }) => code);
  }

  async function createCategory(owner: Visitor, name: string): Promise<string> {
    const response = await owner.post('/categories', { name, description: null }).expect(201);
    return categorySchema.parse(response.body).id;
  }

  async function createProduct(owner: Visitor, change: object = {}): Promise<Product> {
    const response = await owner.post('/products', { ...productInput, ...change }).expect(201);
    return productSchema.parse(response.body);
  }

  async function search(person: Visitor, query: string) {
    const response = await person.get(`/products?${query}`).expect(200);
    const { items, total } = productPageSchema.parse(response.body);
    return { names: items.map(({ name }) => name), total };
  }

  beforeAll(async () => {
    app = await createTestApp({ inbox });
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('company isolation', () => {
    let ownerA: Visitor;
    let ownerB: Visitor;
    let locationB: Location;
    let categoryB: string;
    let productB: Product;

    beforeAll(async () => {
      [ownerA, ownerB] = await Promise.all([createOwner(), createOwner()]);
      locationB = await createLocation(ownerB, 'B-1');
      categoryB = await createCategory(ownerB, 'Only in B');
      productB = await createProduct(ownerB, { categoryId: categoryB });
    });

    it('lists nothing from another company', async () => {
      expect(await locationCodes(ownerA)).toEqual([]);
      expect((await ownerA.get('/categories').expect(200)).body).toEqual([]);
      expect(await search(ownerA, '')).toEqual({ names: [], total: 0 });
      expect(await search(ownerA, `categoryId=${categoryB}`)).toEqual({ names: [], total: 0 });
    });

    it('answers as if records of another company do not exist', async () => {
      await ownerA.put(`/locations/${locationB.id}`, locationInput).expect(404);
      await ownerA.put(`/categories/${categoryB}`, { name: 'x', description: null }).expect(404);
      await ownerA.delete(`/categories/${categoryB}`).expect(404);
      await ownerA.get(`/products/${productB.id}`).expect(404);
      await ownerA.put(`/products/${productB.id}`, productInput).expect(404);

      expect((await ownerB.get(`/products/${productB.id}`).expect(200)).body).toEqual(productB);
      expect(await locationCodes(ownerB)).toEqual(['B-1']);
    });

    it('refuses links to records of another company', async () => {
      const memberA = await memberOf(ownerA, ownerA.email);
      const memberB = await memberOf(ownerB, ownerB.email);

      await ownerA.post('/products', { ...productInput, categoryId: categoryB }).expect(404);
      await ownerA
        .post('/locations', { ...locationInput, managerMembershipId: memberB.id })
        .expect(404);
      await ownerA.patch(`/members/${memberA.id}`, { locationIds: [locationB.id] }).expect(404);

      expect((await memberOf(ownerA, ownerA.email)).locationIds).toEqual([]);
    });

    it('lets two companies use the same codes and names', async () => {
      await createLocation(ownerA, 'B-1');
      await createCategory(ownerA, 'Only in B');
      await createProduct(ownerA, { barcode: '123' });
      await createProduct(ownerB, { sku: 'OTHER', barcode: '123' });
    });
  });

  describe('permissions', () => {
    it('asks visitors to sign in', async () => {
      const visitor = new Visitor(app, inbox);

      await visitor.get('/locations').expect(401);
      await visitor.get('/categories').expect(401);
      await visitor.get('/products').expect(401);
      await visitor.post('/products', productInput).expect(401);
    });

    it('lets an Employee only view products, without the purchase price', async () => {
      const owner = await createOwner();
      const employee = await addMember(owner, 'EMPLOYEE');
      const category = await createCategory(owner, 'Food');
      const product = await createProduct(owner);

      const single = await employee.get(`/products/${product.id}`).expect(200);
      const list = await employee.get('/products').expect(200);
      expect(productSchema.parse(single.body)).toEqual({ ...product, purchasePrice: null });
      expect(productPageSchema.parse(list.body).items[0]?.purchasePrice).toBeNull();

      await employee.post('/products', productInput).expect(403);
      await employee.put(`/products/${product.id}`, productInput).expect(403);
      await employee.post('/categories', { name: 'x', description: null }).expect(403);
      await employee.put(`/categories/${category}`, { name: 'x', description: null }).expect(403);
      await employee.delete(`/categories/${category}`).expect(403);
      await employee.post('/locations', locationInput).expect(403);
      await employee.put(`/locations/${UNKNOWN_ID}`, locationInput).expect(403);
    });

    it('lets a Manager change products but not locations', async () => {
      const owner = await createOwner();
      const manager = await addMember(owner, 'MANAGER');

      const product = await createProduct(manager);
      expect(product.purchasePrice).toBe('900');
      await manager.put(`/products/${product.id}`, productInput).expect(200);
      await createCategory(manager, 'Food');
      await manager.post('/locations', locationInput).expect(403);
      await manager.put(`/locations/${UNKNOWN_ID}`, locationInput).expect(403);
    });
  });

  describe('locations', () => {
    it('shows Managers and Employees only the locations assigned to them', async () => {
      const owner = await createOwner();
      const employee = await addMember(owner, 'EMPLOYEE');
      const { id } = await memberOf(owner, employee.email);
      const first = await createLocation(owner, 'A');
      const second = await createLocation(owner, 'B');
      expect(await locationCodes(employee)).toEqual([]);

      await owner.patch(`/members/${id}`, { locationIds: [first.id, first.id] }).expect(200);
      expect(await locationCodes(employee)).toEqual(['A']);

      await owner.patch(`/members/${id}`, { locationIds: [second.id] }).expect(200);
      expect(await locationCodes(employee)).toEqual(['B']);

      await owner.patch(`/members/${id}`, { role: 'MANAGER' }).expect(200);
      expect(await locationCodes(employee)).toEqual(['B']);
      expect(await locationCodes(owner)).toEqual(['A', 'B']);
    });

    it('changes nothing when one assigned location is not valid', async () => {
      const owner = await createOwner();
      const employee = await addMember(owner, 'EMPLOYEE');
      const { id } = await memberOf(owner, employee.email);
      const location = await createLocation(owner, 'A');
      await owner.patch(`/members/${id}`, { locationIds: [location.id] }).expect(200);

      await owner
        .patch(`/members/${id}`, { role: 'MANAGER', locationIds: [UNKNOWN_ID] })
        .expect(404);

      expect(await memberOf(owner, employee.email)).toMatchObject({
        role: 'EMPLOYEE',
        locationIds: [location.id],
      });
    });

    it('saves changes, the person in charge and the old values', async () => {
      const owner = await createOwner();
      const { id: managerMembershipId } = await memberOf(owner, owner.email);
      const location = await createLocation(owner, 'shop-1');
      expect(location).toMatchObject({ code: 'SHOP-1', manager: null });

      const response = await owner
        .put(`/locations/${location.id}`, {
          ...locationInput,
          name: 'Old shop',
          managerMembershipId,
          status: 'INACTIVE',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Old shop',
        status: 'INACTIVE',
        manager: { membershipId: managerMembershipId, fullName: 'Test Person' },
      });
      const record = await prisma.auditLog.findFirstOrThrow({
        where: { entityId: location.id, action: 'location.updated' },
      });
      expect(record.metadata).toEqual({
        before: { name: 'Main shop', managerMembershipId: null, status: 'ACTIVE' },
        after: { name: 'Old shop', managerMembershipId, status: 'INACTIVE' },
      });
    });

    it('refuses a code that is already used, whatever its case', async () => {
      const owner = await createOwner();
      await createLocation(owner, 'SHOP');

      const response = await owner
        .post('/locations', { ...locationInput, code: 'shop' })
        .expect(409);

      expect(errorCode(response)).toBe('LOCATION_CODE_TAKEN');
    });
  });

  describe('categories', () => {
    it('refuses a name that is already used, whatever its case', async () => {
      const owner = await createOwner();
      await createCategory(owner, 'Drinks');
      const food = await createCategory(owner, 'Food');

      const created = await owner
        .post('/categories', { name: 'drinks', description: null })
        .expect(409);
      const renamed = await owner
        .put(`/categories/${food}`, { name: 'DRINKS', description: null })
        .expect(409);

      expect([errorCode(created), errorCode(renamed)]).toEqual([
        'CATEGORY_NAME_TAKEN',
        'CATEGORY_NAME_TAKEN',
      ]);
    });

    it('can be deleted only when no product uses it', async () => {
      const owner = await createOwner();
      const categoryId = await createCategory(owner, 'Food');
      const product = await createProduct(owner, { categoryId });

      const refused = await owner.delete(`/categories/${categoryId}`).expect(409);
      expect(errorCode(refused)).toBe('CATEGORY_IN_USE');

      await owner.put(`/products/${product.id}`, productInput).expect(200);
      await owner.delete(`/categories/${categoryId}`).expect(204);
      expect((await owner.get('/categories')).body).toEqual([]);
    });
  });

  describe('products', () => {
    it('keeps amounts exact', async () => {
      const owner = await createOwner();

      const product = await createProduct(owner, {
        purchasePrice: '0.1234',
        sellingPrice: '12345678901234.5678',
        minimumStock: '123456789012345.125',
      });

      expect(product).toMatchObject({
        purchasePrice: '0.1234',
        sellingPrice: '12345678901234.5678',
        minimumStock: '123456789012345.125',
      });
    });

    it.each([
      ['a negative price', { sellingPrice: '-1' }, 'sellingPrice'],
      ['more decimals than are stored', { sellingPrice: '1.00001' }, 'sellingPrice'],
      ['a number in place of text', { purchasePrice: 5 }, 'purchasePrice'],
      ['another notation', { minimumStock: '1e3' }, 'minimumStock'],
      ['a SKU with spaces', { sku: 'A 1' }, 'sku'],
    ])('refuses %s', async (_case, change, path) => {
      const owner = await createOwner();

      const response = await owner.post('/products', { ...productInput, ...change }).expect(422);

      expect(response.body).toMatchObject({ error: { details: [{ path }] } });
    });

    it('refuses a SKU or barcode that is already used', async () => {
      const owner = await createOwner();
      await createProduct(owner, { barcode: '600100' });

      const sku = await owner.post('/products', { ...productInput, sku: 'rice-1' }).expect(409);
      const barcode = await owner
        .post('/products', { ...productInput, sku: 'NEW', barcode: '600100' })
        .expect(409);

      expect([errorCode(sku), errorCode(barcode)]).toEqual(['SKU_TAKEN', 'BARCODE_TAKEN']);
    });

    it('searches by name, SKU and barcode, and filters', async () => {
      const owner = await createOwner();
      const drinks = await createCategory(owner, 'Drinks');
      await createProduct(owner, { name: 'Mango juice', sku: 'JU-1', categoryId: drinks });
      await createProduct(owner, { name: 'Soap 100%', sku: 'SO-1', barcode: '55667' });
      await createProduct(owner, { name: 'Old soap', sku: 'SO-2', status: 'INACTIVE' });

      expect((await search(owner, 'search=MANGO')).names).toEqual(['Mango juice']);
      expect((await search(owner, 'search=so-')).names).toEqual(['Soap 100%']);
      expect((await search(owner, 'search=5566')).names).toEqual(['Soap 100%']);
      expect((await search(owner, 'search=%25')).names).toEqual(['Soap 100%']);
      expect((await search(owner, `categoryId=${drinks}`)).names).toEqual(['Mango juice']);
      expect((await search(owner, 'status=INACTIVE')).names).toEqual(['Old soap']);
      await owner.get('/products?page=0').expect(422);
    });

    it('returns every product once across the pages, even with equal names', async () => {
      const owner = await createOwner();
      const company = await prisma.company.findFirstOrThrow({
        where: { memberships: { some: { user: { email: owner.email } } } },
      });
      await prisma.product.createMany({
        data: Array.from({ length: 45 }, (_, index) => ({
          companyId: company.id,
          name: 'Same name',
          sku: `S-${String(index)}`,
          unit: 'piece',
          purchasePrice: 1,
          sellingPrice: 2,
        })),
      });

      const pages = await Promise.all(
        ['1', '2', '3', '4'].map(async (page) => {
          const response = await owner.get(`/products?page=${page}`).expect(200);
          return productPageSchema.parse(response.body);
        }),
      );

      expect(pages.map(({ items }) => items.length)).toEqual([20, 20, 5, 0]);
      expect(pages.map(({ total }) => total)).toEqual([45, 45, 45, 45]);
      const ids = pages.flatMap(({ items }) => items.map(({ id }) => id));
      expect(new Set(ids).size).toBe(45);
    });

    it('records what changed', async () => {
      const owner = await createOwner();
      const product = await createProduct(owner);

      await owner.put(`/products/${product.id}`, { ...productInput, sellingPrice: '1300' });

      const record = await prisma.auditLog.findFirstOrThrow({
        where: { entityId: product.id, action: 'product.updated' },
      });
      expect(record.metadata).toEqual({
        before: { sellingPrice: '1200.5' },
        after: { sellingPrice: '1300' },
      });
    });
  });
});
