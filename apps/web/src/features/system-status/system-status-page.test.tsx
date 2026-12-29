import type { HealthResponse } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '@/test/render-app';

const healthy: HealthResponse = {
  status: 'ok',
  database: 'up',
  checkedAt: '2026-01-15T09:30:00.000Z',
};

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function services() {
  return within(await screen.findByRole('region', { name: 'Services' }));
}

describe('SystemStatusPage', () => {
  it('shows a loading state until the server answers', async () => {
    stubFetch().mockReturnValue(new Promise(() => undefined));
    renderApp('/status');

    expect(await screen.findByText('Checking services')).toBeInTheDocument();
  });

  it('shows both services as working', async () => {
    stubFetch().mockResolvedValue(Response.json(healthy));
    renderApp('/status');

    expect(await (await services()).findAllByText('Working')).toHaveLength(2);
  });

  it('shows the database as unavailable when the API reports it', async () => {
    const degraded: HealthResponse = { ...healthy, status: 'degraded', database: 'down' };
    stubFetch().mockResolvedValue(Response.json(degraded, { status: 503 }));
    renderApp('/status');

    expect(await (await services()).findByText('Not available')).toBeInTheDocument();
    expect((await services()).getByText('Working')).toBeInTheDocument();
  });

  it('explains when the server cannot be reached, and recovers on a new check', async () => {
    const fetchMock = stubFetch().mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderApp('/status');
    expect(await screen.findByRole('alert')).toHaveTextContent('The server cannot be reached');

    fetchMock.mockResolvedValue(Response.json(healthy));
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }));

    expect(await (await services()).findAllByText('Working')).toHaveLength(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('treats a gateway error page as an unavailable server', async () => {
    stubFetch().mockResolvedValue(new Response('<h1>Bad gateway</h1>', { status: 502 }));
    renderApp('/status');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server is not available right now.',
    );
  });
});
