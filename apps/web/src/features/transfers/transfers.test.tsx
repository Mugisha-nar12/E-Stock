import type { TransferAction, TransferDetails, TransferLocation } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const transferId = '01900000-0000-7000-8000-000000000070';
const productId = '01900000-0000-7000-8000-000000000030';
const warehouse = { id: '01900000-0000-7000-8000-000000000041', name: 'Warehouse' };
const shop = { id: '01900000-0000-7000-8000-000000000042', name: 'Main shop' };
const kiosk = { id: '01900000-0000-7000-8000-000000000043', name: 'Kiosk' };

function createTransfer(
  status: TransferDetails['status'],
  actions: TransferAction[],
): TransferDetails {
  const isSent = status === 'IN_TRANSIT';
  return {
    id: transferId,
    reference: 'TR-7',
    status,
    from: warehouse,
    to: shop,
    productCount: 1,
    requestedBy: 'Eric Mugabo',
    createdAt: '2026-12-30T08:00:00.000Z',
    note: null,
    items: [
      {
        product: { id: productId, name: 'Rice', sku: 'RICE-1', unit: 'kg' },
        requestedQuantity: '10',
        sentQuantity: isSent ? '8' : null,
        receivedQuantity: null,
        missingQuantity: null,
      },
    ],
    events: [
      {
        id: '01900000-0000-7000-8000-000000000080',
        status: 'APPROVED',
        note: null,
        doneBy: 'Eric Mugabo',
        createdAt: '2026-12-30T08:00:00.000Z',
      },
    ],
    actions,
  };
}

function answersFor(transfer: TransferDetails) {
  return {
    'GET /auth/session': () => Response.json(createSession('EMPLOYEE')),
    [`GET /transfers/${transferId}`]: () => Response.json(transfer),
  };
}

function lastBody(fetchMock: ReturnType<typeof stubApi>, path: string): unknown {
  const call = fetchMock.mock.calls.findLast(([url]) => url === `/api${path}`);
  return JSON.parse(call?.[1]?.body as string);
}

describe('a transfer', () => {
  it('offers only the steps that the API allows', async () => {
    stubApi(answersFor(createTransfer('APPROVED', ['CANCEL'])));
    renderApp(`/transfers/${transferId}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'TR-7' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancel transfer' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Send goods' })).not.toBeInTheDocument();
  });

  it('asks why goods are missing only when they are', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({
      ...answersFor(createTransfer('IN_TRANSIT', ['RECEIVE'])),
      [`POST /transfers/${transferId}/receipt`]: () =>
        Response.json(createTransfer('RECEIVED', [])),
    });
    renderApp(`/transfers/${transferId}`);
    await user.click(await screen.findByRole('button', { name: 'Receive goods' }));
    const dialog = within(screen.getByRole('dialog'));
    const quantity = dialog.getByLabelText('Rice');
    expect(quantity).toHaveValue('8');
    expect(dialog.queryByLabelText('Why are goods missing?')).not.toBeInTheDocument();

    await user.clear(quantity);
    await user.type(quantity, '7.5');
    await user.type(dialog.getByLabelText('Why are goods missing?'), 'A bag broke');
    await user.click(dialog.getByRole('button', { name: 'Add to stock' }));
    expect(await screen.findByText('The goods are added to the stock.')).toBeVisible();
    expect(lastBody(fetchMock, `/transfers/${transferId}/receipt`)).toEqual({
      items: [{ productId, quantity: '7.5' }],
      note: 'A bag broke',
    });
  });

  it('shows what the server refused beside the product', async () => {
    const user = userEvent.setup();
    const details = [{ path: 'items.0.quantity', message: 'validation.notEnoughStock' }];
    stubApi({
      ...answersFor(createTransfer('APPROVED', ['SEND'])),
      [`POST /transfers/${transferId}/dispatch`]: () => apiError('VALIDATION_FAILED', 422, details),
    });
    renderApp(`/transfers/${transferId}`);
    await user.click(await screen.findByRole('button', { name: 'Send goods' }));
    await user.click(screen.getByRole('button', { name: 'Send now' }));
    expect(await screen.findByLabelText('Rice')).toHaveAccessibleDescription(
      /There is not enough of this product/,
    );
  });
});

describe('a new transfer', () => {
  it('keeps one end at a place where the person works', async () => {
    const user = userEvent.setup();
    const locations: TransferLocation[] = [
      { ...kiosk, isYours: false },
      { ...shop, isYours: true },
      { ...warehouse, isYours: false },
    ];
    stubApi({
      'GET /auth/session': () => Response.json(createSession('EMPLOYEE')),
      'GET /transfers/locations': () => Response.json(locations),
    });
    renderApp('/transfers/new');
    const to = await screen.findByLabelText('To');
    const destinations = () =>
      within(to)
        .getAllByRole('option')
        .map(({ textContent }) => textContent);

    await user.selectOptions(screen.getByLabelText('From'), 'Main shop');
    expect(destinations()).toEqual(['Choose a location', 'Kiosk', 'Warehouse']);
    await user.selectOptions(to, 'Kiosk');
    await user.selectOptions(screen.getByLabelText('From'), 'Warehouse');
    expect(destinations()).toEqual(['Choose a location', 'Main shop']);
    expect(to).toHaveValue('');
  });
});
