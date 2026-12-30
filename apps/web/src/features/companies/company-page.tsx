import { companySchema, type Company, type CompanyProfile } from '@e-stock/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { SuccessNotice } from '@/components/ui/success-notice';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { apiGet, apiSend } from '@/lib/api-client';
import { companyQueryKey, sessionQueryKey } from '@/lib/query-keys';
import { CompanyForm } from './company-form';
import { TransferSettings } from './transfer-settings';

export function CompanyPage() {
  const { t } = useTranslation();
  const { name } = useActiveCompany();
  const canUpdate = usePermission('company.update');
  const company = useQuery({
    queryKey: companyQueryKey,
    queryFn: ({ signal }) => apiGet('/company', { schema: companySchema, signal }),
  });

  return (
    <>
      <PageHeader title={t('company.title')} description={t('company.description', { name })} />
      <Card>
        {company.isPending && <Loading />}
        {company.isLoadingError && (
          <LoadError error={company.error} onRetry={() => void company.refetch()} />
        )}
        {company.data &&
          (canUpdate ? (
            <EditCompany company={company.data} />
          ) : (
            <CompanyDetails company={company.data} />
          ))}
      </Card>
      {company.data && <TransferSettings company={company.data} />}
    </>
  );
}

function EditCompany({ company }: { company: Company }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const updateCompany = useMutation({
    mutationFn: (body: CompanyProfile) =>
      apiSend('PUT', '/company', { body, schema: companySchema }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(companyQueryKey, updated);
      // The company name also appears in the header.
      await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    },
  });

  return (
    <div className="space-y-5">
      {updateCompany.isSuccess && <SuccessNotice message={t('common.saved')} />}
      <CompanyForm
        company={company}
        submitLabel={t('common.save')}
        isPending={updateCompany.isPending}
        error={updateCompany.error}
        onSubmit={updateCompany.mutate}
      />
    </div>
  );
}

const detailFields = [
  'name',
  'registrationNumber',
  'email',
  'phone',
  'address',
  'currency',
  'timeZone',
] as const;

function CompanyDetails({ company }: { company: Company }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      <dl className="grid gap-4 sm:grid-cols-2">
        {detailFields.map((field) => (
          <div key={field}>
            <dt className="text-sm text-ink-muted">{t(`company.${field}`)}</dt>
            <dd className="font-medium wrap-anywhere">{company[field] ?? t('common.notGiven')}</dd>
          </div>
        ))}
      </dl>
      <p className="text-ink-muted">{t('company.readOnly')}</p>
    </div>
  );
}
