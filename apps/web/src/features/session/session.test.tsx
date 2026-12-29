import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const signedOut = () => apiError('UNAUTHENTICATED', 401);
const signedIn = () => Response.json(createSession());

describe('access to pages', () => {
  it('asks a visitor to sign in, then returns to the page they wanted', async () => {
    const answers = {
      'GET /auth/session': signedOut,
      'POST /auth/sign-in': () => {
        answers['GET /auth/session'] = signedIn;
        return new Response(null, { status: 204 });
      },
    };
    stubApi(answers);
    const router = renderApp('/account');

    await userEvent.type(await screen.findByLabelText('Email address'), 'aline@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account');
  });

  it('points to the test inbox after sign-up on a developer computer', async () => {
    stubApi({
      'GET /auth/session': signedOut,
      'POST /auth/sign-up': () => new Response(null, { status: 204 }),
    });
    renderApp('/sign-up');

    await userEvent.type(await screen.findByLabelText('Email address'), 'aline@example.test');
    await userEvent.click(screen.getByRole('button', { name: 'Send the link' }));

    expect(await screen.findByRole('link', { name: 'Open the test inbox' })).toHaveAttribute(
      'href',
      'http://localhost:8025',
    );
  });

  it('explains a failed sign-in and keeps the email address', async () => {
    stubApi({
      'GET /auth/session': signedOut,
      'POST /auth/sign-in': () => apiError('INVALID_CREDENTIALS', 401),
    });
    renderApp('/sign-in');

    await userEvent.type(await screen.findByLabelText('Email address'), 'aline@example.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email address or password is not correct.',
    );
    expect(screen.getByLabelText('Email address')).toHaveValue('aline@example.test');
  });

  it('sends a user without a company to choose or create one', async () => {
    stubApi({
      'GET /auth/session': () =>
        Response.json({ ...createSession(), activeCompany: null, companies: [] }),
    });
    renderApp('/users');

    expect(await screen.findByText('You are not in a company yet')).toBeInTheDocument();
  });

  it('returns to sign-in when the session ends during work', async () => {
    const answers: Parameters<typeof stubApi>[0] = {
      'GET /auth/session': signedIn,
      'PATCH /account': () => {
        answers['GET /auth/session'] = signedOut;
        return signedOut();
      },
    };
    stubApi(answers);
    renderApp('/account');

    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('hides user management from roles that cannot use it', async () => {
    stubApi({ 'GET /auth/session': () => Response.json(createSession('MANAGER')) });
    renderApp('/users');

    expect(await screen.findByText('Your role does not allow this.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Company' })).toBeInTheDocument();
  });
});
