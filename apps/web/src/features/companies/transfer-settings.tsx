import { companySchema, type Company, type CompanySettings } from '@e-stock/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { Card } from '@/components/ui/card';
import { SuccessNotice } from '@/components/ui/success-notice';
import { usePermission } from '@/features/session/use-session';
import { apiSend } from '@/lib/api-client';
import { companyQueryKey } from '@/lib/query-keys';

export function TransferSettings({ company }: { company: Company }) {
  const { t } = useTranslation();
  const canUpdate = usePermission('company.update');
  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">{t('company.transfers')}</h2>
      {canUpdate ? (
        <SettingsForm company={company} />
      ) : (
        <p>{t(company.transfersNeedApproval ? 'company.approvalOn' : 'company.approvalOff')}</p>
      )}
    </Card>
  );
}

function SettingsForm({ company: { transfersNeedApproval } }: { company: Company }) {
  const { t } = useTranslation();
  const hintId = useId();
  const queryClient = useQueryClient();
  const saveSettings = useMutation({
    mutationFn: (body: CompanySettings) =>
      apiSend('PUT', '/company/settings', { body, schema: companySchema }),
    onSuccess: (updated) => {
      queryClient.setQueryData(companyQueryKey, updated);
    },
  });
  const { register, handleSubmit } = useForm<CompanySettings>({
    defaultValues: { transfersNeedApproval },
  });

  return (
    <>
      {saveSettings.isSuccess && <SuccessNotice message={t('common.saved')} />}
      <Form
        submitLabel={t('company.saveTransferSettings')}
        isPending={saveSettings.isPending}
        error={saveSettings.error}
        onSubmit={handleSubmit((settings) => {
          saveSettings.mutate(settings);
        })}
      >
        <div>
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              aria-describedby={hintId}
              {...register('transfersNeedApproval')}
            />
            {t('company.transfersNeedApproval')}
          </label>
          <p id={hintId} className="text-sm text-ink-muted">
            {t('company.transfersNeedApprovalHint')}
          </p>
        </div>
      </Form>
    </>
  );
}
