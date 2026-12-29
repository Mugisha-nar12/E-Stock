import type { SetupOptions, SetupSuggestion } from '@e-stock/contracts';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const options: SetupOptions = {
  likelyBusinessType: null,
  usesAi: true,
  startingPoints: [
    {
      businessType: 'GROCERY',
      categories: [
        { name: 'Drinks', description: null },
        { name: 'Bread', description: null },
      ],
      locations: [{ name: 'Main shop', code: 'SHOP-1', type: 'SHOP' }],
    },
  ],
};

const suggestion: SetupSuggestion = {
  source: 'AI',
  businessType: 'OTHER',
  categories: [{ name: 'Hives', description: 'Wooden hives' }],
  locations: [],
};

const answers = {
  'GET /auth/session': () => Response.json(createSession()),
  'GET /setup': () => Response.json(options),
};

describe('company setup', () => {
  it('saves only what stays ticked', async () => {
    const fetchMock = stubApi({
      ...answers,
      'POST /setup': () => Response.json({ categoriesAdded: 1, locationsAdded: 0 }),
    });
    renderApp('/setup');

    await userEvent.click(await screen.findByRole('button', { name: 'Grocery or general shop' }));
    await userEvent.click(screen.getByLabelText('Bread'));
    await userEvent.click(screen.getByLabelText(/Main shop/));
    await userEvent.click(screen.getByRole('button', { name: 'Add 1 item' }));

    expect(await screen.findByText('1 new category. 0 new locations.')).toBeInTheDocument();
    const body = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')?.[1]?.body;
    expect(JSON.parse(body as string)).toEqual({
      categories: [{ name: 'Drinks', description: null }],
      locations: [],
    });
  });

  it('cannot save an empty choice', async () => {
    stubApi({ ...answers, 'POST /setup/suggestion': () => Response.json(suggestion) });
    renderApp('/setup');
    await userEvent.type(await screen.findByLabelText('What does your company do?'), 'Bees');
    await userEvent.click(screen.getByRole('button', { name: 'Suggest what to add' }));

    await userEvent.click(await screen.findByLabelText(/Hives/));

    expect(screen.getByRole('button', { name: 'Add 0 items' })).toBeDisabled();
  });

  it('says that an outside AI service reads the description, and explains the limit', async () => {
    stubApi({ ...answers, 'POST /setup/suggestion': () => apiError('TOO_MANY_REQUESTS', 429) });
    renderApp('/setup');
    expect(await screen.findByText(/outside AI service/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('What does your company do?'), 'Bees');
    await userEvent.click(screen.getByRole('button', { name: 'Suggest what to add' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts.');
    expect(screen.getByLabelText('What does your company do?')).toHaveValue('Bees');
  });

  it('is not shown to a Manager', async () => {
    stubApi({ 'GET /auth/session': () => Response.json(createSession('MANAGER')) });
    renderApp('/setup');
    expect(await screen.findByText('You cannot open this page')).toBeInTheDocument();
  });
});
