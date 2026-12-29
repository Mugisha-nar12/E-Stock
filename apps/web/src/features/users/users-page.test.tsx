import type { Invitation, Location, Member } from '@e-stock/contracts';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '@/test/render-app';
import { apiError, createSession, stubApi } from '@/test/stub-api';

const session = createSession();

const owner: Member = {
  id: '01900000-0000-7000-8000-000000000010',
  fullName: session.user.fullName,
  email: session.user.email,
  role: 'OWNER',
  status: 'ACTIVE',
  locationIds: [],
};

const invitation: Invitation = {
  id: '01900000-0000-7000-8000-000000000020',
  email: 'eric@example.test',
  role: 'EMPLOYEE',
  expiresAt: '2099-01-01T00:00:00.000Z',
};

const pageAnswers = {
  'GET /auth/session': () => Response.json(session),
  'GET /members': () => Response.json([owner]),
  'GET /invitations': () => Response.json([] as Invitation[]),
  'GET /locations': () => Response.json([]),
};

async function sendInvitation(email: string) {
  await userEvent.click(await screen.findByRole('button', { name: 'Invite someone' }));
  await userEvent.type(screen.getByLabelText('Email address'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
}

describe('UsersPage', () => {
  it('checks the email address before sending an invitation', async () => {
    const fetchMock = stubApi(pageAnswers);
    renderApp('/users');

    await sendInvitation('not an address');

    expect(await screen.findByLabelText('Email address')).toHaveAccessibleDescription(
      'Enter an email address, such as name@example.com.',
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/invitations',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('says when an invitation is saved but its email was not sent', async () => {
    const answers = {
      ...pageAnswers,
      'POST /invitations': () => {
        answers['GET /invitations'] = () => Response.json([invitation]);
        return Response.json({ ...invitation, emailSent: false }, { status: 201 });
      },
    };
    stubApi(answers);
    renderApp('/users');

    await sendInvitation(invitation.email);

    expect(await screen.findByRole('alert')).toHaveTextContent('the email could not be sent');
    const list = await screen.findByRole('table', { name: 'Open invitations' });
    expect(within(list).getByText(invitation.email)).toBeInTheDocument();
  });

  it('confirms that an invitation was cancelled', async () => {
    const answers = {
      ...pageAnswers,
      'GET /invitations': () => Response.json([invitation]),
      [`DELETE /invitations/${invitation.id}`]: () => {
        answers['GET /invitations'] = () => Response.json([]);
        return new Response(null, { status: 204 });
      },
    };
    stubApi(answers);
    renderApp('/users');

    await userEvent.click(
      await screen.findByRole('button', { name: `Cancel the invitation to ${invitation.email}` }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel invitation' }));

    expect(await screen.findByText('No one is waiting to join.')).toBeInTheDocument();
    expect(
      screen.getByText(`The invitation to ${invitation.email} is cancelled.`),
    ).toBeInTheDocument();
  });

  it('explains why the last Owner cannot be changed', async () => {
    stubApi({
      ...pageAnswers,
      [`PATCH /members/${owner.id}`]: () => apiError('LAST_OWNER', 409),
    });
    renderApp('/users');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Aline Uwase' }));
    await userEvent.selectOptions(await screen.findByLabelText('Role'), 'Manager');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('at least one Owner');
  });

  it('sends the ticked locations, and hides them for an Owner', async () => {
    const location: Location = {
      id: '01900000-0000-7000-8000-000000000040',
      name: 'Main shop',
      code: 'SHOP-1',
      type: 'SHOP',
      address: null,
      manager: null,
      status: 'ACTIVE',
    };
    const employee: Member = {
      ...owner,
      id: '01900000-0000-7000-8000-000000000011',
      fullName: 'Eric Mugabo',
      email: 'eric@example.test',
      role: 'EMPLOYEE',
    };
    const fetchMock = stubApi({
      ...pageAnswers,
      'GET /members': () => Response.json([owner, employee]),
      'GET /locations': () => Response.json([location]),
      [`PATCH /members/${employee.id}`]: () => Response.json(employee),
    });
    renderApp('/users');

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Eric Mugabo' }));
    await userEvent.selectOptions(await screen.findByLabelText('Role'), 'Owner');
    expect(screen.queryByLabelText('Main shop')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Role'), 'Manager');
    await userEvent.click(screen.getByLabelText('Main shop'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Eric Mugabo is updated.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/members/${employee.id}`,
      expect.objectContaining({
        body: JSON.stringify({ role: 'MANAGER', status: 'ACTIVE', locationIds: [location.id] }),
      }),
    );
  });
});
