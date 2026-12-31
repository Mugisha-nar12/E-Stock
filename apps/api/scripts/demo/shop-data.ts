/** The example shop. The people, companies and numbers are invented. */

export const COMPANY_NAME = 'Umurava General Store';

export const PEOPLE = {
  owner: { fullName: 'Aline Uwase', email: 'owner@demo.test' },
  manager: { fullName: 'Eric Habimana', email: 'manager@demo.test' },
  employee: { fullName: 'Grace Mukamana', email: 'employee@demo.test' },
};

export const LOCATIONS = {
  warehouse: { name: 'Gikondo Warehouse', code: 'WH-1', type: 'WAREHOUSE', address: 'Gikondo' },
  kimironko: { name: 'Kimironko Shop', code: 'SHOP-1', type: 'SHOP', address: 'Kimironko' },
  nyabugogo: { name: 'Nyabugogo Shop', code: 'SHOP-2', type: 'SHOP', address: 'Nyabugogo' },
} as const;
export type LocationKey = keyof typeof LOCATIONS;

export const CATEGORIES = ['Food', 'Drinks', 'Cleaning', 'Household'] as const;

export interface DemoProduct {
  name: string;
  sku: string;
  category: (typeof CATEGORIES)[number];
  unit: string;
  purchasePrice: string;
  sellingPrice: string;
  minimumStock: string;
  /** The first count at each location. */
  opening: Partial<Record<LocationKey, string>>;
}

const everywhere = { warehouse: '80', kimironko: '70', nyabugogo: '60' };

/** Sold every day, and always in stock. */
export const EVERYDAY_PRODUCTS: DemoProduct[] = [
  product('Rice 5 kg', 'RICE-5', 'Food', 'bag', 6800, 8000),
  product('Sugar 1 kg', 'SUGAR-1', 'Food', 'bag', 1350, 1600),
  product('Maize flour 2 kg', 'FLOUR-2', 'Food', 'bag', 1700, 2100),
  product('Cooking oil 1 L', 'OIL-1', 'Food', 'bottle', 2300, 2800),
  product('Salt 500 g', 'SALT-500', 'Food', 'packet', 250, 400),
  product('Water 1.5 L', 'WATER-15', 'Drinks', 'bottle', 450, 700),
  product('Tea 250 g', 'TEA-250', 'Drinks', 'packet', 900, 1300),
  product('Bar soap', 'SOAP-BAR', 'Cleaning', 'piece', 550, 800),
  product('Washing powder 1 kg', 'WASH-1', 'Cleaning', 'packet', 2100, 2700),
  product('Toilet paper, 10 rolls', 'PAPER-10', 'Household', 'pack', 2600, 3300),
];

/** Nearly gone, so that the dashboard has something to warn about. */
export const SCARCE_PRODUCTS: (DemoProduct & { sold: string })[] = [
  scarce('Milk powder 400 g', 'MILK-400', 'Food', 'tin', 3900, 4800, '20', '13'),
  scarce('Bleach 1 L', 'BLEACH-1', 'Cleaning', 'bottle', 1100, 1500, '24', '18'),
  scarce('LED bulb 9 W', 'BULB-9', 'Household', 'piece', 1200, 1800, '15', '15'),
];

export const SUPPLIERS = [
  { name: 'Demo Food Wholesale', phone: '+250 780 000 001' },
  { name: 'Demo Home Supplies', phone: '+250 780 000 002' },
];
export const CUSTOMERS = [
  { name: 'Demo Hotel', phone: '+250 780 000 003' },
  { name: 'Demo Restaurant', phone: '+250 780 000 004' },
];

function product(
  name: string,
  sku: string,
  category: DemoProduct['category'],
  unit: string,
  purchasePrice: number,
  sellingPrice: number,
): DemoProduct {
  return {
    name,
    sku,
    category,
    unit,
    purchasePrice: String(purchasePrice),
    sellingPrice: String(sellingPrice),
    minimumStock: '30',
    opening: everywhere,
  };
}

function scarce(
  name: string,
  sku: string,
  category: DemoProduct['category'],
  unit: string,
  purchasePrice: number,
  sellingPrice: number,
  opening: string,
  sold: string,
): DemoProduct & { sold: string } {
  return {
    ...product(name, sku, category, unit, purchasePrice, sellingPrice),
    minimumStock: '10',
    opening: { kimironko: opening },
    sold,
  };
}
