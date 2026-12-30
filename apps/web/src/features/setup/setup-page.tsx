import type { SetupResult, SetupSuggestion } from '@e-stock/contracts';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { TextLink } from '@/components/ui/text-link';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { BusinessStep } from './business-step';
import { FinishedStep } from './finished-step';
import { ReviewStep } from './review-step';
import { useSetupOptions } from './setup-queries';

export function SetupPage() {
  return usePermission('company.setUp') ? <SetupSteps /> : <NoAccess />;
}

function SetupSteps() {
  const { t } = useTranslation();
  const { name } = useActiveCompany();
  const options = useSetupOptions();
  const [suggestion, setSuggestion] = useState<SetupSuggestion | null>(null);
  const [result, setResult] = useState<SetupResult | null>(null);

  if (result) {
    return (
      <NextStep key="finished">
        <FinishedStep result={result} />
      </NextStep>
    );
  }
  if (suggestion) {
    return (
      <NextStep key="review">
        <ReviewStep
          suggestion={suggestion}
          onBack={() => {
            setSuggestion(null);
          }}
          onApplied={setResult}
        />
      </NextStep>
    );
  }
  return (
    <>
      <PageHeader title={t('setup.title', { name })} description={t('setup.description')} />
      {options.isPending && (
        <Card>
          <Loading />
        </Card>
      )}
      {options.isLoadingError && (
        <LoadError error={options.error} onRetry={() => void options.refetch()} />
      )}
      {options.data && <BusinessStep options={options.data} onSuggested={setSuggestion} />}
      <p>
        <TextLink to="/dashboard">{t('setup.skip')}</TextLink>
      </p>
    </>
  );
}

function focusOnArrival(element: HTMLElement | null) {
  element?.focus();
}

/** Moves the keyboard, the screen reader and the scroll position to the start of the new step. */
function NextStep({ children }: { children: ReactNode }) {
  return (
    <div ref={focusOnArrival} tabIndex={-1} className="scroll-mt-24 space-y-6 outline-none">
      {children}
    </div>
  );
}
