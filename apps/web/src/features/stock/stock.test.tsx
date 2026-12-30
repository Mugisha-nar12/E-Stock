import type { Location, StockItem, StockMovement } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const productId = '01900000-0000-7000-8000-000000000030';
const product = { id: productId, name: 'Rice', sku: 'RICE-1', unit: 'kg' };

const shop: Location = {
  id: '01900000-0000-7000-8000-000000000040',
  name: 'Main shop',
  code: 'SHOP-1',
  type: 'SHOP',
  address: null,
  manager: null,
  status: 'ACTIVE',
};

const stock: StockItem = {
  product,
  quantity: '12.5',
  purchasePrice: '900',
  sellingPrice: '1200',
  minimumStock: '0',
  alert: null,
  inTransit: '0',
  balances: [{ locationId: shop.id, locationName: shop.name, quantity: '12.5' }],
};

const received: StockMovement = {
  id: '01900000-0000-7000-8000-000000000050',
  product,
  locationName: shop.name,
  quantityChange: '12.5',
  balanceAfter: '12.5',
  postedAt: '2026-12-30T22:30:00.000Z',
  postedBy: 'Eric Mugabo',
  transaction: {
    id: '01900000-0000-7000-8000-000000000060',
    type: 'STOCK_IN',
    reference: 'DN-7',
    reason: 'Supplier',
    isReversed: false,
    document: null,
  },
};

const answers = {
  'GET /auth/session': () => Response.json(createSession()),
  'GET /locations': () => Response.json([shop]),
  [`GET /stock/products/${productId}`]: () => Response.json(stock),
  [`GET /stock/movements?productId=${productId}`]: () =>
    Response.json({ items: [received], total: 1 }),
};

function sentBody(fetchMock: ReturnType<typeof stubApi>, path: string): unknown {
  const call = fetchMock.mock.calls.findLast(([url, init]) => url === path && init?.body);
  return JSON.parse(call?.[1]?.body as string);
}

describe('stock of a product', () => {
  it('explains a refused entry and repeats it with the same request key', async () => {
    const fetchMock = stubApi({
      ...answers,
      'POST /stock/entries': () => apiError('INSUFFICIENT_STOCK', 409),
    });
    renderApp(`/stock/${productId}`);

    await userEvent.click(await screen.findByRole('button', { name: 'Stock out' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('Recorded here now: 12.5 kg.')).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Take from stock' }));
    expect(dialog.getAllByText('Fill in this field.')).toHaveLength(2);

    await userEvent.type(dialog.getByLabelText('Quantity'), '20');
    await userEvent.type(dialog.getByLabelText('Reason'), 'Damaged');
    await userEvent.click(dialog.getByRole('button', { name: 'Take from stock' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'There is not enough stock at this location.',
    );
    const first = sentBody(fetchMock, '/api/stock/entries');
    expect(first).toMatchObject({
      type: 'STOCK_OUT',
      productId,
      locationId: shop.id,
      quantity: '20',
      reason: 'Damaged',
      reference: null,
    });

    await userEvent.click(dialog.getByRole('button', { name: 'Take from stock' }));
    expect(sentBody(fetchMock, '/api/stock/entries')).toEqual(first);
  });

  it('shows history in the time zone of the company', async () => {
    stubApi(answers);
    renderApp(`/stock/${productId}`);

    const history = await screen.findByRole('table', { name: 'Stock movements' });
    expect(within(history).getByText('+12.5 kg')).toBeInTheDocument();
    expect(within(history).getByText('Supplier · Ref. DN-7')).toBeInTheDocument();
    expect(within(history).getByText(/Dec 31, 2026/)).toBeInTheDocument();
  });

  it('lets an Employee record stock but not correct or reverse it', async () => {
    stubApi({ ...answers, 'GET /auth/session': () => Response.json(createSession('EMPLOYEE')) });
    renderApp(`/stock/${productId}`);

    expect(await screen.findByRole('button', { name: 'Stock in' })).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Stock movements' });
    expect(screen.queryByRole('button', { name: 'Correct quantity' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reverse/ })).not.toBeInTheDocument();
  });
});

describe('stock levels', () => {
  it('shows the minimum of each product, and says when there is none', async () => {
    const low = {
      ...stock,
      product: { ...product, id: '01900000-0000-7000-8000-000000000031', name: 'Sugar' },
      minimumStock: '20',
      alert: 'LOW',
    };
    stubApi({
      ...answers,
      'GET /categories': () => Response.json([]),
      'GET /stock/products?': () => Response.json({ items: [stock, low], total: 2 }),
    });
    renderApp('/stock');

    const sugar = within(await screen.findByRole('row', { name: /^Sugar/ }));
    expect(sugar.getByText('Minimum: 20 kg')).toBeInTheDocument();
    expect(sugar.getByText('Low stock')).toBeInTheDocument();
    const rice = within(screen.getByRole('row', { name: /^Rice/ }));
    expect(rice.getByText('No minimum')).toBeInTheDocument();
  });
});

describe('navigation', () => {
  it('groups the pages and shows only those that the role allows', async () => {
    stubApi({ ...answers, 'GET /auth/session': () => Response.json(createSession('EMPLOYEE')) });
    renderApp(`/stock/${productId}`);

    const trade = within(await screen.findByRole('list', { name: 'Buying and selling' }));
    expect(trade.getByRole('link', { name: 'Sales' })).toBeInTheDocument();
    expect(trade.queryByRole('link', { name: 'Purchases' })).not.toBeInTheDocument();
  });
});

describe('activity', () => {
  it('names each action and what it was about', async () => {
    stubApi({
      ...answers,
      'GET /activity?page=1': () =>
        Response.json({
          items: [
            {
              id: received.id,
              action: 'stock.recorded',
              actorName: 'Eric Mugabo',
              subject: 'Rice',
              createdAt: received.postedAt,
            },
          ],
          total: 1,
        }),
    });
    renderApp('/activity');

    expect(await screen.findByText('Recorded stock in or out')).toBeInTheDocument();
    expect(screen.getByText('Rice')).toBeInTheDocument();
  });
});
