import {
  locationSchema,
  memberListSchema,
  productSchema,
  type Location,
  type Product,
} from '@e-stock/contracts';
import type { Visitor } from './visitor.js';

export const locationInput = {
  name: 'Main shop',
  code: 'SHOP-1',
  type: 'SHOP',
  address: null,
  managerMembershipId: null,
  status: 'ACTIVE',
};

export const productInput = {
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

export async function createLocation(owner: Visitor, code: string): Promise<Location> {
  const response = await owner.post('/locations', { ...locationInput, code }).expect(201);
  return locationSchema.parse(response.body);
}

export async function createProduct(owner: Visitor, sku: string): Promise<Product> {
  const response = await owner.post('/products', { ...productInput, sku, name: sku }).expect(201);
  return productSchema.parse(response.body);
}

/** Adds a person who works only in these locations. */
export async function addStaff(
  owner: Visitor,
  person: Visitor,
  role: 'MANAGER' | 'EMPLOYEE',
  locationIds: string[],
): Promise<Visitor> {
  await owner.addMember(person, role);
  const members = memberListSchema.parse((await owner.get('/members').expect(200)).body);
  const id = members.find(({ email }) => email === person.email)?.id ?? '';
  await owner.patch(`/members/${id}`, { locationIds }).expect(200);
  return person;
}

export const contactInput = {
  name: 'Kigali Wholesale',
  phone: null,
  email: null,
  address: null,
  status: 'ACTIVE',
};
