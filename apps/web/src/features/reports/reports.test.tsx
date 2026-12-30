import type { Role, StockSummary, TradeReport } from '@e-stock/contracts';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render-app';
import { createSession, stubApi } from '@/test/stub-api';

const PERIOD = 'from=2026-12-01&to=2026-12-31';
const report: TradeReport = {
  rows: [
    {
      id: '01900000-0000-7000-8000-000000000090',
      reference: 'SA-1',
      date: '2026-12-30',
      contactName: 'Hotel Umucyo, Kigali',
      locationName: 'Main shop',
      invoiceNumber: '=7',
      total: '2401.00',
    },
  ],
  rowCount: 1,
  total: '2401.00',
};

function start(role: Role, answers: Parameters<typeof stubApi>[0]) {
  return stubApi({
    'GET /auth/session': () => Response.json(createSession(role)),
    'GET /locations': () => Response.json([]),
    ...answers,
  });
}

describe('reports', () => {
  it('download what they show', async () => {
    const files: Blob[] = [];
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: (file: Blob) => {
          files.push(file);
          return 'blob:test';
        },
        revokeObjectURL: vi.fn(),
      }),
    );
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    start('MANAGER', { [`GET /reports/sales?${PERIOD}`]: () => Response.json(report) });
    renderApp(`/reports/sales?${PERIOD}`);

    expect(await screen.findByRole('link', { name: 'SA-1' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Download CSV' }));
    expect(names).toEqual(['sales-2026-12-01-to-2026-12-31.csv']);
    expect(await files[0]?.text()).toBe(
      'Sale,Date,Customer,Invoice or receipt number,Location,Total\r\n' +
        'SA-1,2026-12-30,"Hotel Umucyo, Kigali",\'=7,Main shop,2401.00\r\n',
    );
  });

  it('explain a period in the wrong order and do not ask for it', async () => {
    const fetchMock = start('OWNER', {
      [`GET /reports/sales?${PERIOD}`]: () => Response.json(report),
    });
    renderApp(`/reports/sales?${PERIOD}`);
    await screen.findByRole('link', { name: 'SA-1' });
    fetchMock.mockClear();

    fireEvent.change(screen.getByLabelText('To and including'), {
      target: { value: '2026-11-30' },
    });
    expect(
      await screen.findByText('Choose the same day as the first one, or a later day.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'SA-1' })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('are closed to Employees', async () => {
    start('EMPLOYEE', {});
    renderApp('/reports/stock');
    expect(await screen.findByText('Your role does not allow this.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument();
  });
});

describe('the dashboard', () => {
  const empty = () => Response.json({ items: [], total: 0 });
  const summary: StockSummary = { productCount: 12, lowCount: 2, outCount: 0, value: '1500.50' };
  const lists = {
    'GET /stock/products?alert=ANY': empty,
    'GET /stock/movements?': empty,
    'GET /sales?status=CONFIRMED': empty,
  };

  it('opens first, and links the alerts to their products', async () => {
    start('OWNER', {
      ...lists,
      'GET /stock/summary?': () => Response.json(summary),
      'GET /purchases?status=CONFIRMED': empty,
    });
    renderApp('/');
    expect(await screen.findByText('RWF 1,500.5')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See low stock' })).toHaveAttribute(
      'href',
      '/stock?alert=LOW',
    );
    expect(screen.queryByRole('link', { name: 'See out of stock' })).not.toBeInTheDocument();
    expect(await screen.findByText('There are no purchases yet.')).toBeInTheDocument();
  });

  it('shows Employees no value and no purchases', async () => {
    start('EMPLOYEE', {
      ...lists,
      'GET /stock/summary?': () => Response.json({ ...summary, value: null }),
    });
    renderApp('/');
    expect(await screen.findByText('Latest sales')).toBeInTheDocument();
    expect(screen.queryByText('Stock value')).not.toBeInTheDocument();
    expect(screen.queryByText('Latest purchases')).not.toBeInTheDocument();
  });
});
