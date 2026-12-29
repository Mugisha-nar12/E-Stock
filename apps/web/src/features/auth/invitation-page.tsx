import { invitationPreviewSchema, type InvitationPreview } from '@e-stock/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { TextLink } from '@/components/ui/text-link';
import { createSignInState } from '@/features/session/session-routes';
import { useRestartAtHome, useSessionQuery } from '@/features/session/use-session';
import { useSignOut } from '@/features/session/use-sign-out';
import { apiSend, noContent } from '@/lib/api-client';
import { useErrorText } from '@/lib/use-error-text';
import { LinkPage } from './link-page';
import { NewAccountForm } from './new-account-form';

export function InvitationPage() {
  return <LinkPage page={InvitationForToken} />;
}

function InvitationForToken({ token }: { token: string }) {
  const { t } = useTranslation();
  const invitation = useQuery({
    queryKey: ['invitation-link', token],
    queryFn: ({ signal }) =>
      apiSend('POST', '/invitation-links/preview', {
        body: { token },
        schema: invitationPreviewSchema,
        signal,
      }),
    // Once accepted, the link stops working. Checking it again would replace a filled-in form.
    staleTime: Infinity,
  });

  if (invitation.isPending) {
    return <Loading />;
  }
  if (invitation.error) {
    return (
      <>
        <title>{`${t('invitation.loadingTitle')} · E-Stock`}</title>
        <LoadError error={invitation.error} onRetry={() => void invitation.refetch()} />
      </>
    );
  }
  const { companyName, role, email } = invitation.data;
  return (
    <>
      <PageHeader
        title={t('invitation.title', { company: companyName })}
        description={t('invitation.description', { role: t(`roles.${role}`) })}
      />
      <p className="wrap-anywhere">{t('invitation.for', { email })}</p>
      <AcceptInvitation invitation={invitation.data} token={token} />
    </>
  );
}

function AcceptInvitation({ invitation, token }: { invitation: InvitationPreview; token: string }) {
  const { t } = useTranslation();
  const location = useLocation();
  const session = useSessionQuery();

  if (session.isPending) {
    return <Loading />;
  }
  if (session.error) {
    return <LoadError error={session.error} onRetry={() => void session.refetch()} />;
  }
  if (session.data?.user.email === invitation.email) {
    return <JoinButton token={token} />;
  }
  if (session.data) {
    return <OtherAccount signedInAs={session.data.user.email} invited={invitation.email} />;
  }
  if (invitation.hasAccount) {
    return (
      <>
        <p>{t('invitation.signInFirst')}</p>
        <TextLink to="/sign-in" state={createSignInState(location)}>
          {t('invitation.signIn')}
        </TextLink>
      </>
    );
  }
  return (
    <>
      <p>{t('invitation.newAccount')}</p>
      <NewAccountForm
        path="/invitation-links/accept-as-new-user"
        token={token}
        submitLabel={t('invitation.createAndAccept')}
      />
    </>
  );
}

function JoinButton({ token }: { token: string }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const restartAtHome = useRestartAtHome();
  const accept = useMutation({
    mutationFn: () =>
      apiSend('POST', '/invitation-links/accept', { body: { token }, schema: noContent }),
    onSuccess: restartAtHome,
  });
  return (
    <>
      {accept.error && <ErrorNotice title={t('errors.title')} message={errorText(accept.error)} />}
      <Button
        disabled={accept.isPending}
        onClick={() => {
          accept.mutate();
        }}
      >
        {t('invitation.accept')}
      </Button>
    </>
  );
}

function OtherAccount({ signedInAs, invited }: { signedInAs: string; invited: string }) {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <>
      <p className="wrap-anywhere">
        {t('invitation.otherAccount', { email: signedInAs, invited })}
      </p>
      <Button
        variant="secondary"
        disabled={signOut.isPending}
        onClick={() => {
          signOut.mutate();
        }}
      >
        {t('invitation.signOut')}
      </Button>
    </>
  );
}
