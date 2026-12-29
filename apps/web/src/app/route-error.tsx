import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';

/** Shown when a page crashes, in place of a blank screen. */
export function RouteError() {
  const { t } = useTranslation();
  return (
    <main className="mx-auto max-w-xl p-4 sm:p-8">
      <ErrorNotice
        title={t('errors.pageTitle')}
        message={t('errors.pageText')}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              window.location.reload();
            }}
          >
            {t('errors.reload')}
          </Button>
        }
      />
    </main>
  );
}
