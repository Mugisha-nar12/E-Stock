import { companySchema, type CompanyProfile } from '@e-stock/contracts';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { useRestartAt } from '@/features/session/use-session';
import { apiSend } from '@/lib/api-client';
import { CompanyForm } from './company-form';

export function NewCompanyPage() {
  const { t } = useTranslation();
  const restartAtSetup = useRestartAt('/setup');
  const createCompany = useMutation({
    mutationFn: (body: CompanyProfile) =>
      apiSend('POST', '/companies', { body, schema: companySchema }),
    onSuccess: restartAtSetup,
  });

  return (
    <>
      <PageHeader title={t('companies.newTitle')} description={t('companies.newDescription')} />
      <Card>
        <CompanyForm
          submitLabel={t('companies.create')}
          isPending={createCompany.isPending}
          error={createCompany.error}
          onSubmit={createCompany.mutate}
        />
      </Card>
    </>
  );
}
