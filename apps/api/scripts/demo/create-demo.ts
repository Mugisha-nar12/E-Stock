/**
 * Adds an example shop to the app on this computer, to show the app to someone.
 * It works through the running app, like people do, so nothing here goes around its rules.
 *
 *   pnpm demo
 */
import { randomUUID } from 'node:crypto';
import {
  businessDay,
  categorySchema,
  companySchema,
  contactSchema,
  currentSessionSchema,
  locationSchema,
  memberListSchema,
  productSchema,
  tradeDetailsSchema,
  transferDetailsSchema,
  type TradeDetails,
} from '@e-stock/contracts';
import { loadEnvFile } from '../../src/config/load-env-file.ts';
import { Person, Problem, type Addresses } from './person.ts';
import {
  CATEGORIES,
  COMPANY_NAME,
  CUSTOMERS,
  EVERYDAY_PRODUCTS,
  LOCATIONS,
  PEOPLE,
  SCARCE_PRODUCTS,
  SUPPLIERS,
  type DemoProduct,
  type LocationKey,
} from './shop-data.ts';

/** Everyone may know it: these accounts exist only on this computer, and hold invented data. */
const PASSWORD = 'umurava-demo';
const TIME_ZONE = 'Africa/Kigali';
const DAYS = 30;

interface Item {
  productId: string;
  quantity: string;
  unitPrice: string;
}

interface Shop {
  owner: Person;
  manager: Person;
  employee: Person;
  locationIds: Record<LocationKey, string>;
  productIds: Map<string, string>;
  supplierIds: string[];
  customerIds: string[];
}

function readAddresses(): Addresses {
  loadEnvFile();
  const web = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
  if (new URL(web).hostname !== 'localhost') {
    throw new Problem('The demo is only for the app on your own computer.');
  }
  return {
    web: new URL(web).origin,
    api: `http://localhost:${process.env.API_PORT ?? '3000'}`,
    inbox: 'http://localhost:8025',
  };
}

function daysAgo(days: number): string {
  return businessDay(TIME_ZONE, new Date(Date.now() - days * 24 * 60 * 60 * 1000));
}

function findId(ids: Map<string, string>, sku: string): string {
  const id = ids.get(sku);
  if (!id) {
    throw new Error(`There is no demo product ${sku}.`);
  }
  return id;
}

/** Goes around the list, so that any index has an element. */
function pick<Value>(values: readonly Value[], index: number): Value {
  return values[index % values.length] as Value;
}

async function createCompany(owner: Person): Promise<string> {
  const session = currentSessionSchema.parse(await owner.request('GET', '/auth/session'));
  const count = session.companies.filter(({ name }) => name.startsWith(COMPANY_NAME)).length;
  const { name } = await owner.post(
    '/companies',
    {
      name: count === 0 ? COMPANY_NAME : `${COMPANY_NAME} ${count + 1}`,
      registrationNumber: null,
      email: null,
      phone: null,
      address: 'Kigali',
      currency: 'RWF',
      timeZone: TIME_ZONE,
    },
    companySchema,
  );
  await owner.request('PUT', '/company/settings', { transfersNeedApproval: true });
  return name;
}

async function createLocations(owner: Person): Promise<Record<LocationKey, string>> {
  const create = async (key: LocationKey) => {
    const location = { ...LOCATIONS[key], managerMembershipId: null, status: 'ACTIVE' };
    return (await owner.post('/locations', location, locationSchema)).id;
  };
  return {
    warehouse: await create('warehouse'),
    kimironko: await create('kimironko'),
    nyabugogo: await create('nyabugogo'),
  };
}

async function addStaff(
  owner: Person,
  person: Person,
  role: 'MANAGER' | 'EMPLOYEE',
  locationIds: string[],
): Promise<void> {
  await person.join(() => owner.request('POST', '/invitations', { email: person.email, role }));
  const members = memberListSchema.parse(await owner.request('GET', '/members'));
  const id = members.find(({ email }) => email === person.email)?.id ?? '';
  await owner.request('PATCH', `/members/${id}`, { locationIds });
}

async function createProducts(
  owner: Person,
  locationIds: Record<LocationKey, string>,
): Promise<Map<string, string>> {
  const categoryIds = new Map<string, string>();
  for (const name of CATEGORIES) {
    const category = await owner.post('/categories', { name, description: null }, categorySchema);
    categoryIds.set(name, category.id);
  }

  const productIds = new Map<string, string>();
  const products: DemoProduct[] = [...EVERYDAY_PRODUCTS, ...SCARCE_PRODUCTS];
  for (const { category, opening, ...details } of products) {
    const { id } = await owner.post(
      '/products',
      {
        name: details.name,
        sku: details.sku,
        unit: details.unit,
        purchasePrice: details.purchasePrice,
        sellingPrice: details.sellingPrice,
        minimumStock: details.minimumStock,
        categoryId: categoryIds.get(category) ?? null,
        barcode: null,
        description: null,
        status: 'ACTIVE',
      },
      productSchema,
    );
    productIds.set(details.sku, id);
    for (const [key, quantity] of Object.entries(opening)) {
      await owner.request('POST', '/stock/corrections', {
        type: 'OPENING_BALANCE',
        requestKey: randomUUID(),
        productId: id,
        locationId: locationIds[key as LocationKey],
        quantity,
        reference: null,
        reason: 'First count',
      });
    }
  }
  return productIds;
}

async function createContacts(
  owner: Person,
  path: 'suppliers' | 'customers',
  contacts: { name: string; phone: string }[],
): Promise<string[]> {
  const ids: string[] = [];
  for (const contact of contacts) {
    const body = { ...contact, email: null, address: 'Kigali', status: 'ACTIVE' };
    ids.push((await owner.post(`/${path}`, body, contactSchema)).id);
  }
  return ids;
}

async function trade(
  person: Person,
  path: 'purchases' | 'sales',
  details: { locationId: string; contactId: string | null; date: string; items: Item[] },
  invoiceNumber: string | null = null,
): Promise<TradeDetails> {
  const body = { ...details, requestKey: randomUUID(), invoiceNumber, note: null };
  return person.post(`/${path}`, body, tradeDetailsSchema);
}

/** One delivery to the warehouse each week. */
async function recordPurchases(shop: Shop): Promise<void> {
  for (const [index, days] of [28, 21, 14, 7, 1].entries()) {
    const products = EVERYDAY_PRODUCTS.filter((_, position) => position % 2 === index % 2);
    await trade(
      shop.manager,
      'purchases',
      {
        locationId: shop.locationIds.warehouse,
        contactId: pick(shop.supplierIds, index),
        date: daysAgo(days),
        items: products.map(({ sku, purchasePrice }) => ({
          productId: findId(shop.productIds, sku),
          quantity: '20',
          unitPrice: purchasePrice,
        })),
      },
      `INV-${2041 + index * 7}`,
    );
  }
}

/** One to three sales a day in the two shops. The numbers only have to look natural. */
async function recordSales(shop: Shop): Promise<void> {
  let count = 0;
  for (let days = DAYS - 1; days >= 0; days -= 1) {
    for (let sale = 0; sale <= pick([1, 0, 2, 1, 1, 2, 0], days); sale += 1) {
      const inKimironko = count % 3 !== 2;
      const items = Array.from({ length: 1 + (count % 3) }, (_, position): Item => {
        const { sku, sellingPrice } = pick(EVERYDAY_PRODUCTS, count * 3 + position);
        return {
          productId: findId(shop.productIds, sku),
          quantity: pick(['2', '1', '4', '3', '1'], count + position),
          unitPrice: sellingPrice,
        };
      });
      await trade(inKimironko ? shop.employee : shop.manager, 'sales', {
        locationId: inKimironko ? shop.locationIds.kimironko : shop.locationIds.nyabugogo,
        contactId: count % 4 === 0 ? pick(shop.customerIds, count / 4) : null,
        date: daysAgo(days),
        items,
      });
      count += 1;
    }
  }

  await trade(shop.employee, 'sales', {
    locationId: shop.locationIds.kimironko,
    contactId: null,
    date: daysAgo(2),
    items: SCARCE_PRODUCTS.map(({ sku, sold, sellingPrice }) => ({
      productId: findId(shop.productIds, sku),
      quantity: sold,
      unitPrice: sellingPrice,
    })),
  });
}

async function cancelOneSale(shop: Shop): Promise<void> {
  const [product] = EVERYDAY_PRODUCTS;
  if (!product) {
    return;
  }
  const { id } = await trade(shop.employee, 'sales', {
    locationId: shop.locationIds.kimironko,
    contactId: null,
    date: daysAgo(1),
    items: [
      {
        productId: findId(shop.productIds, product.sku),
        quantity: '10',
        unitPrice: product.sellingPrice,
      },
    ],
  });
  await shop.owner.request('POST', `/sales/${id}/cancellation`, {
    reason: 'Entered 10 instead of 1',
  });
}

/** One transfer that arrived, one on the way, and one that waits for approval. */
async function moveStock(shop: Shop): Promise<void> {
  const itemsOf = (skus: string[], quantity: string) =>
    skus.map((sku) => ({ productId: findId(shop.productIds, sku), quantity }));
  const request = async (
    person: Person,
    to: LocationKey,
    items: ReturnType<typeof itemsOf>,
    note: string,
  ) => {
    const { warehouse, [to]: toLocationId } = shop.locationIds;
    const body = { requestKey: randomUUID(), fromLocationId: warehouse, toLocationId, note, items };
    return (await person.post('/transfers', body, transferDetailsSchema)).id;
  };

  const weekly = itemsOf(['RICE-5', 'SUGAR-1', 'OIL-1'], '20');
  const arrived = await request(shop.manager, 'kimironko', weekly, 'Weekly delivery');
  await shop.manager.request('POST', `/transfers/${arrived}/dispatch`, { items: weekly });
  await shop.employee.request('POST', `/transfers/${arrived}/receipt`, {
    items: weekly,
    note: null,
  });

  const drinks = itemsOf(['WATER-15', 'TEA-250'], '15');
  const onTheWay = await request(shop.manager, 'nyabugogo', drinks, 'Drinks for the weekend');
  await shop.manager.request('POST', `/transfers/${onTheWay}/dispatch`, { items: drinks });

  const soap = itemsOf(['SOAP-BAR', 'WASH-1'], '12');
  await request(shop.employee, 'kimironko', soap, 'We are selling more soap this week');
}

async function main(): Promise<void> {
  const addresses = readAddresses();
  const owner = new Person(PEOPLE.owner, PASSWORD, addresses);
  const manager = new Person(PEOPLE.manager, PASSWORD, addresses);
  const employee = new Person(PEOPLE.employee, PASSWORD, addresses);

  console.log('Making the example shop. This takes less than a minute.');
  await owner.signInOrSignUp();
  const companyName = await createCompany(owner);
  const locationIds = await createLocations(owner);
  await addStaff(owner, manager, 'MANAGER', Object.values(locationIds));
  await addStaff(owner, employee, 'EMPLOYEE', [locationIds.kimironko]);

  const shop: Shop = {
    owner,
    manager,
    employee,
    locationIds,
    productIds: await createProducts(owner, locationIds),
    supplierIds: await createContacts(owner, 'suppliers', SUPPLIERS),
    customerIds: await createContacts(owner, 'customers', CUSTOMERS),
  };
  await recordPurchases(shop);
  await recordSales(shop);
  await cancelOneSale(shop);
  await moveStock(shop);

  console.log(`\n"${companyName}" is ready. Open ${addresses.web} and sign in:`);
  console.log(`  Owner     ${PEOPLE.owner.email}`);
  console.log(`  Manager   ${PEOPLE.manager.email}`);
  console.log(`  Employee  ${PEOPLE.employee.email}`);
  console.log(`  Password for all three: ${PASSWORD}`);
}

try {
  await main();
} catch (error) {
  if (!(error instanceof Problem)) {
    throw error;
  }
  console.error(error.message);
  process.exitCode = 1;
}
