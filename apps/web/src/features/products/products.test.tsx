import type { Product } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const rice: Product = {
  id: '01900000-0000-7000-8000-000000000030',
  name: 'Rice',
  sku: 'RICE-1',
  barcode: null,
  category: null,
  description: null,
  unit: 'kg',
  purchasePrice: '900',
  sellingPrice: '1200.5',
  minimumStock: '10',
  status: 'ACTIVE',
};

const ownerAnswers = {
  'GET /auth/session': () => Response.json(createSession()),
  'GET /categories': () => Response.json([]),
};

describe('products', () => {
  it('keeps the search in the address and returns to the first page', async () => {
    stubApi({
      ...ownerAnswers,
      'GET /products?page=2': () => Response.json({ items: [rice], total: 21 }),
      'GET /products?search=soap': () => Response.json({ items: [], total: 0 }),
    });
    const router = renderApp('/products?page=2');
    expect(await screen.findByText('21 to 21 of 21')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Name, SKU or barcode'), 'soap{Enter}');

    expect(await screen.findByText('No product matches your search.')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?search=soap');
    expect(screen.getByLabelText('Name, SKU or barcode')).toHaveFocus();
  });

  it('shows prices without rounding, and no purchase price to an Employee', async () => {
    stubApi({
      ...ownerAnswers,
      'GET /auth/session': () => Response.json(createSession('EMPLOYEE')),
      'GET /products?': () =>
        Response.json({ items: [{ ...rice, purchasePrice: null }], total: 1 }),
    });
    renderApp('/products');

    const table = await screen.findByRole('table', { name: 'Products' });
    expect(within(table).getByText(/1,200\.5/)).toBeInTheDocument();
    expect(within(table).queryByText('Purchase price')).not.toBeInTheDocument();
    expect(within(table).getByRole('link', { name: 'View Rice' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add product' })).not.toBeInTheDocument();
  });

  it('checks amounts before saving and explains a SKU that is taken', async () => {
    stubApi({ ...ownerAnswers, 'POST /products': () => apiError('SKU_TAKEN', 409) });
    renderApp('/products/new');

    await userEvent.type(await screen.findByLabelText('Name'), 'Rice');
    await userEvent.type(screen.getByLabelText('SKU'), 'rice-1');
    await userEvent.type(screen.getByLabelText('Unit'), 'kg');
    await userEvent.type(screen.getByLabelText('Purchase price'), '1,000');
    await userEvent.type(screen.getByLabelText('Selling price'), '1200');
    await userEvent.click(screen.getByRole('button', { name: 'Add product' }));
    expect(await screen.findByText(/Enter an amount such as/)).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Purchase price'));
    await userEvent.type(screen.getByLabelText('Purchase price'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Add product' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Another product already uses this SKU.',
    );
  });
});
