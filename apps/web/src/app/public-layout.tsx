import { Link, Outlet } from 'react-router';
import { Card } from '@/components/ui/card';
import { Brand } from './brand';
import { MAIN_CONTENT_ID, SkipLink } from './skip-link';

/** The frame around pages that do not need a signed-in user. */
export function PublicLayout() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg space-y-6 p-4 sm:py-12">
      <SkipLink />
      <header>
        <Link to="/" className="inline-flex min-h-11 items-center rounded-lg">
          <Brand />
        </Link>
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
        <Card className="space-y-5">
          <Outlet />
        </Card>
      </main>
    </div>
  );
}
