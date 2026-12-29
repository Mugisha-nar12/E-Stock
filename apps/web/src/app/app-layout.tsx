import { Outlet } from 'react-router';
import { MainNavigation } from './main-navigation';
import { MobileMenu } from './mobile-menu';

function Brand() {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold">
      <img src="/icon.svg" alt="" className="size-8" />
      E-Stock
    </span>
  );
}

export function AppLayout() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#main-content"
        className="sr-only rounded-lg bg-surface px-4 py-3 font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:text-primary-strong"
      >
        Skip to content
      </a>
      <header className="sticky top-0 flex h-16 items-center gap-2 border-b border-line bg-surface px-2 sm:px-4 lg:hidden">
        <MobileMenu />
        <Brand />
      </header>
      <aside className="sticky top-0 hidden h-dvh border-r border-line bg-surface p-4 lg:block">
        <div className="mb-6 px-3 py-2">
          <Brand />
        </div>
        <MainNavigation />
      </aside>
      <main id="main-content" tabIndex={-1} className="outline-none">
        <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
