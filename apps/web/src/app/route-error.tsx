import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';

/** Shown when a page crashes, in place of a blank screen. */
export function RouteError() {
  return (
    <main className="mx-auto max-w-xl p-4 sm:p-8">
      <ErrorNotice
        title="This page could not be shown"
        message="Reload the page. If the problem continues, contact your administrator."
        action={
          <Button
            variant="secondary"
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload page
          </Button>
        }
      />
    </main>
  );
}
