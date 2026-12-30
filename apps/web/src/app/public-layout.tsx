import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router';
import { Card } from '@/components/ui/card';
import { Brand } from './brand';
import { MAIN_CONTENT_ID, SkipLink } from './skip-link';
import { StockFigure } from './stock-figure';

/** The frame around pages that do not need a signed-in user. */
export function PublicLayout() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      <div className="mx-auto w-full max-w-lg space-y-6 p-4 sm:py-12 lg:self-center">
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
      <ProductPanel />
    </div>
  );
}

/** Says what the product does. Only on screens with room beside the form. */
function ProductPanel() {
  const { t } = useTranslation();
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col justify-center gap-10 overflow-hidden bg-primary-strong p-12 text-white lg:flex print:hidden">
      <StockFigure className="mx-auto min-h-0 w-full max-w-xl shrink" />
      <div className="mx-auto w-full max-w-xl">
        <p className="max-w-md text-3xl font-semibold tracking-tight text-balance">
          {t('publicPanel.title')}
        </p>
        <p className="mt-3 max-w-md">{t('publicPanel.text')}</p>
      </div>
    </aside>
  );
}
