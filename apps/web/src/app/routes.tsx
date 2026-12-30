import type { ComponentType } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { Loading } from '@/components/ui/loading';
import { RequireCompany, RequireSession, VisitorsOnly } from '@/features/session/session-routes';
import { AppLayout } from './app-layout';
import { NotFoundPage } from './not-found-page';
import { PublicLayout } from './public-layout';
import { Root } from './root';
import { RouteError } from './route-error';

/** A page whose code is downloaded when it is first opened. */
function page(path: string, load: () => Promise<ComponentType>): RouteObject {
  return { path, lazy: async () => ({ Component: await load() }) };
}

const visitorPages = [
  page('sign-in', async () => (await import('@/features/auth/sign-in-page')).SignInPage),
  page('sign-up', async () => (await import('@/features/auth/sign-up-page')).SignUpPage),
  page(
    'forgot-password',
    async () => (await import('@/features/auth/forgot-password-page')).ForgotPasswordPage,
  ),
];

const publicPages = [
  page(
    'sign-up/complete',
    async () => (await import('@/features/auth/complete-sign-up-page')).CompleteSignUpPage,
  ),
  page(
    'reset-password',
    async () => (await import('@/features/auth/reset-password-page')).ResetPasswordPage,
  ),
  page('invitation', async () => (await import('@/features/auth/invitation-page')).InvitationPage),
  page(
    'status',
    async () => (await import('@/features/system-status/system-status-page')).SystemStatusPage,
  ),
];

const accountPages = [
  page('account', async () => (await import('@/features/account/account-page')).AccountPage),
  page(
    'companies',
    async () => (await import('@/features/companies/companies-page')).CompaniesPage,
  ),
  page(
    'companies/new',
    async () => (await import('@/features/companies/new-company-page')).NewCompanyPage,
  ),
];

const companyPages = [
  { index: true, element: <Navigate to="/dashboard" replace /> },
  page('company', async () => (await import('@/features/companies/company-page')).CompanyPage),
  page(
    'dashboard',
    async () => (await import('@/features/dashboard/dashboard-page')).DashboardPage,
  ),
  page('reports', async () => (await import('@/features/reports/reports-page')).ReportsPage),
  page(
    'reports/stock',
    async () => (await import('@/features/reports/stock-report-page')).StockReportPage,
  ),
  page(
    'reports/movements',
    async () => (await import('@/features/reports/movement-report-page')).MovementReportPage,
  ),
  page(
    'reports/purchases',
    async () => (await import('@/features/reports/trade-report-page')).PurchaseReportPage,
  ),
  page(
    'reports/sales',
    async () => (await import('@/features/reports/trade-report-page')).SalesReportPage,
  ),
  page('stock', async () => (await import('@/features/stock/stock-page')).StockPage),
  page(
    'stock/:productId',
    async () => (await import('@/features/stock/product-stock-page')).ProductStockPage,
  ),
  page('movements', async () => (await import('@/features/stock/movements-page')).MovementsPage),
  page(
    'transfers',
    async () => (await import('@/features/transfers/transfers-page')).TransfersPage,
  ),
  page(
    'transfers/new',
    async () => (await import('@/features/transfers/new-transfer-page')).NewTransferPage,
  ),
  page(
    'transfers/:transferId',
    async () => (await import('@/features/transfers/transfer-page')).TransferPage,
  ),
  page('purchases', async () => (await import('@/features/trades/trades-page')).PurchasesPage),
  page(
    'purchases/new',
    async () => (await import('@/features/trades/new-trade-page')).NewPurchasePage,
  ),
  page(
    'purchases/:tradeId',
    async () => (await import('@/features/trades/trade-page')).PurchasePage,
  ),
  page('sales', async () => (await import('@/features/trades/trades-page')).SalesPage),
  page('sales/new', async () => (await import('@/features/trades/new-trade-page')).NewSalePage),
  page('sales/:tradeId', async () => (await import('@/features/trades/trade-page')).SalePage),
  page('suppliers', async () => (await import('@/features/contacts/contacts-page')).SuppliersPage),
  page('customers', async () => (await import('@/features/contacts/contacts-page')).CustomersPage),
  page('activity', async () => (await import('@/features/activity/activity-page')).ActivityPage),
  page('products', async () => (await import('@/features/products/products-page')).ProductsPage),
  page(
    'products/new',
    async () => (await import('@/features/products/new-product-page')).NewProductPage,
  ),
  page(
    'products/:productId',
    async () => (await import('@/features/products/product-page')).ProductPage,
  ),
  page(
    'categories',
    async () => (await import('@/features/categories/categories-page')).CategoriesPage,
  ),
  page(
    'locations',
    async () => (await import('@/features/locations/locations-page')).LocationsPage,
  ),
  page('setup', async () => (await import('@/features/setup/setup-page')).SetupPage),
  page('users', async () => (await import('@/features/users/users-page')).UsersPage),
];

export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    hydrateFallbackElement: (
      <div className="mx-auto max-w-lg p-4 sm:p-8">
        <Loading />
      </div>
    ),
    children: [
      {
        element: <PublicLayout />,
        children: [
          { element: <VisitorsOnly />, children: visitorPages },
          ...publicPages,
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireSession />,
        children: [
          {
            element: <AppLayout />,
            children: [...accountPages, { element: <RequireCompany />, children: companyPages }],
          },
        ],
      },
    ],
  },
];
