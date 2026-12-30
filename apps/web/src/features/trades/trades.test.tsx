import type { Contact, Location, Role, StockItem, TradeDetails } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const saleId = '01900000-0000-7000-8000-000000000090';
const shop: Location = {
  id: '01900000-0000-7000-8000-000000000042',
  name: 'Main shop',
  code: 'SHOP-1',
  type: 'SHOP',
  address: null,
  manager: null,
  status: 'ACTIVE',
};
const rice: StockItem = {
  product: {
    id: '01900000-0000-7000-8000-000000000030',
    name: 'Rice',
    sku: 'RICE-1',
    unit: 'kg',
  },
  purchasePrice: null,
  sellingPrice: '1200.5',
  quantity: '10',
  minimumStock: '0',
  alert: null,
  inTransit: '0',
  balances: [{ locationId: shop.id, locationName: shop.name, quantity: '10' }],
};
const customer: Contact = {
  id: '01900000-0000-7000-8000-000000000050',
  name: 'Hotel Umucyo',
  phone: null,
  email: null,
  address: null,
  status: 'ACTIVE',
};
const sale: TradeDetails = {
  id: saleId,
  reference: 'SA-4',
  status: 'CONFIRMED',
  location: { id: shop.id, name: shop.name },
  contact: null,
  date: '2026-12-30',
  invoiceNumber: null,
  productCount: 1,
  total: '3001.25',
  createdBy: 'Eric Mugabo',
  createdAt: '2026-12-30T08:00:00.000Z',
  note: null,
  items: [{ product: rice.product, quantity: '2.5', unitPrice: '1200.5', lineTotal: '3001.25' }],
  cancellation: null,
  canCancel: false,
};

function startSale(role: Role, post: () => Response) {
  return stubApi({
    'GET /auth/session': () => Response.json(createSession(role)),
    'GET /locations': () => Response.json([shop]),
    [`GET /stock/products?locationId=${shop.id}`]: () => Response.json({ items: [rice], total: 1 }),
    [`GET /stock/products/${rice.product.id}`]: () => Response.json(rice),
    'POST /customers': () => Response.json(customer),
    'POST /sales': post,
    [`GET /sales/${saleId}`]: () => Response.json(sale),
  });
}

async function addRice(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Add products' }));
  await user.click(await screen.findByRole('button', { name: 'Add Rice' }));
  await user.click(screen.getByRole('button', { name: 'Done' }));
  return within(screen.getByRole('group', { name: 'Rice' }));
}

describe('a new sale', () => {
  it('adds up exactly, and keeps the usual price for an Employee', async () => {
    const user = userEvent.setup();
    const fetchMock = startSale('EMPLOYEE', () => Response.json(sale));
    renderApp('/sales/new');
    const line = await addRice(user);
    expect(line.getByLabelText('Selling price')).toHaveAttribute('readonly');
    expect(screen.getByText(/Only an Owner or Manager can change a price/)).toBeVisible();

    await user.type(line.getByLabelText('Quantity'), '2.5');
    expect(line.getByText(/3,001\.25/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Confirm sale' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'SA-4' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Cancel sale' })).not.toBeInTheDocument();

    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(JSON.parse(call?.[1]?.body as string)).toMatchObject({
      locationId: shop.id,
      contactId: null,
      invoiceNumber: null,
      items: [{ productId: rice.product.id, quantity: '2.5', unitPrice: '1200.5' }],
    });
  });

  it('adds a new customer without saving the sale', async () => {
    const user = userEvent.setup();
    const fetchMock = startSale('OWNER', () => Response.json(sale));
    renderApp('/sales/new');
    await user.click(await screen.findByRole('button', { name: 'New customer' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText('Name'), 'Hotel Umucyo');
    await user.click(dialog.getByRole('button', { name: 'Add customer' }));
    expect(await screen.findByText('Hotel Umucyo')).toBeVisible();
    expect(screen.queryByText('Add at least one product.')).not.toBeInTheDocument();
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(posts.map(([path]) => path)).toEqual(['/api/customers']);
  });

  it('shows what the server refused beside the product', async () => {
    const user = userEvent.setup();
    const details = [{ path: 'items.0.quantity', message: 'validation.notEnoughStock' }];
    startSale('OWNER', () => apiError('VALIDATION_FAILED', 422, details));
    renderApp('/sales/new');
    const line = await addRice(user);
    await user.type(line.getByLabelText('Quantity'), '11');
    await user.click(screen.getByRole('button', { name: 'Confirm sale' }));
    expect(await line.findByText(/There is not enough of this product/)).toBeVisible();
    expect(line.getByLabelText('Quantity')).toHaveFocus();
  });
});

it('keeps purchases and suppliers away from Employees', async () => {
  stubApi({ 'GET /auth/session': () => Response.json(createSession('EMPLOYEE')) });
  renderApp('/purchases');
  expect(await screen.findByText('You cannot open this page')).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Purchases' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Suppliers' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sales' })).toBeInTheDocument();
});
