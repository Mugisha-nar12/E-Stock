import { emailOnlySchema, type EmailOnly } from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextField } from '@/components/form/text-field';
import { PageHeader } from '@/components/page-header';
import { TestInboxNote } from '@/components/test-inbox-note';
import { Button } from '@/components/ui/button';
import { apiSend, noContent } from '@/lib/api-client';

interface RequestLinkFormProps {
  path: '/auth/sign-up' | '/auth/forgot-password';
  title: string;
  description: string;
  submitLabel: string;
  sentMessage: (email: string) => string;
}

/** Asks for an email address, then says to check the inbox. */
export function RequestLinkForm(props: RequestLinkFormProps) {
  const { t } = useTranslation();
  const requestLink = useMutation({
    mutationFn: (body: EmailOnly) => apiSend('POST', props.path, { body, schema: noContent }),
  });
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(emailOnlySchema),
    defaultValues: { email: '' },
  });

  if (requestLink.isSuccess) {
    return (
      <div role="status" className="space-y-5 wrap-anywhere">
        <PageHeader
          title={t('checkEmail.title')}
          description={props.sentMessage(requestLink.variables.email)}
        />
        {import.meta.env.DEV ? <TestInboxNote /> : <p>{t('checkEmail.hint')}</p>}
        <Button
          variant="secondary"
          onClick={() => {
            requestLink.reset();
          }}
        >
          {t('common.tryAgain')}
        </Button>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={props.title} description={props.description} />
      <Form
        submitLabel={props.submitLabel}
        isPending={requestLink.isPending}
        error={requestLink.error}
        onSubmit={handleSubmit((values) => {
          requestLink.mutate(values);
        })}
      >
        <TextField
          label={t('fields.email')}
          type="email"
          autoComplete="email"
          error={formState.errors.email}
          {...register('email')}
        />
      </Form>
    </>
  );
}
