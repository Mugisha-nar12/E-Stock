import { Outlet } from 'react-router';
import { useSession } from '@/features/session/use-session';
import { CompanySwitcher } from './company-switcher';
import { MobileMenu } from './mobile-menu';
import { Sidebar } from './sidebar';
import { MAIN_CONTENT_ID, SkipLink } from './skip-link';
import { UserMenu } from './user-menu';

/** The frame around every page for signed-in users. */
export function AppLayout() {
  const { activeCompany } = useSession();
  return (
    <div className="min-h-dvh md:flex">
      <SkipLink />
      <Sidebar />
      <div className="min-w-0 grow">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-1 border-b border-line bg-surface px-2 sm:px-4 lg:px-8 print:hidden">
          {activeCompany && <MobileMenu />}
          <CompanySwitcher />
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="outline-none">
          <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
