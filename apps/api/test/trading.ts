import { randomUUID } from 'node:crypto';
import {
  apiErrorResponseSchema,
  businessDay,
  contactSchema,
  productSchema,
  stockItemSchema,
  tradeDetailsSchema,
  type Contact,
  type Location,
  type Product,
  type TradeDetails,
} from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Response, Test } from 'supertest';
import { contactInput, createLocation, createProduct } from './shop.js';
import type { TestInbox } from './test-inbox.js';
import { companyProfile, Visitor } from './visitor.js';

/** A product with its quantity and the price for one unit. */
export type Item = [product: Product, quantity: string, unitPrice: string];

/** A company with two locations and two products, which cost 900 and sell for 1200. */
export interface Business {
  owner: Visitor;
  shop: Location;
  warehouse: Location;
  rice: Product;
  sugar: Product;
  supplier: Contact;
  customer: Contact;
}

type Changes = { person?: Visitor } & Record<string, unknown>;

export const today = businessDay(companyProfile.timeZone);

export async function createBusiness(
  app: NestExpressApplication,
  inbox: TestInbox,
): Promise<Business> {
  const owner = await new Visitor(app, inbox).signUp();
  await owner.createCompany();
  const contact = async (kind: string) =>
    contactSchema.parse((await owner.post(`/${kind}`, contactInput).expect(201)).body);
  return {
    owner,
    shop: await createLocation(owner, 'SHOP-1'),
    warehouse: await createLocation(owner, 'WH-1'),
    rice: await createProduct(owner, 'RICE'),
    sugar: await createProduct(owner, 'SUGAR'),
    supplier: await contact('suppliers'),
    customer: await contact('customers'),
  };
}

function trade(
  path: 'purchases' | 'sales',
  { owner, shop }: Business,
  items: Item[],
  { person = owner, ...changes }: Changes = {},
): Test {
  return person.post(`/${path}`, {
    requestKey: randomUUID(),
    locationId: shop.id,
    contactId: null,
    date: today,
    invoiceNumber: null,
    note: null,
    items: items.map(([{ id }, quantity, unitPrice]) => ({ productId: id, quantity, unitPrice })),
    ...changes,
  });
}

/** Buys for the shop, unless the changes say otherwise. */
export const buy = (business: Business, items: Item[], changes?: Changes): Test =>
  trade('purchases', business, items, changes);
/** Sells from the shop, unless the changes say otherwise. */
export const sell = (business: Business, items: Item[], changes?: Changes): Test =>
  trade('sales', business, items, changes);

export const cancel = (
  person: Visitor,
  path: 'purchases' | 'sales',
  { id }: { id: string },
): Test => person.post(`/${path}/${id}/cancellation`, { reason: 'Wrong product' });

export async function saved(test: Test, status = 201): Promise<TradeDetails> {
  return tradeDetailsSchema.parse((await test.expect(status)).body);
}

export function fieldErrors(response: Response) {
  return apiErrorResponseSchema.parse(response.body).error.details;
}

export async function quantityAt({ owner }: Business, { id }: Product, location: Location) {
  const response = await owner.get(`/stock/products/${id}`).expect(200);
  const { balances } = stockItemSchema.parse(response.body);
  return balances.find(({ locationId }) => locationId === location.id)?.quantity ?? '0';
}

export async function purchasePriceOf({ owner }: Business, { id }: Product) {
  return productSchema.parse((await owner.get(`/products/${id}`).expect(200)).body).purchasePrice;
}
