import { stockReportQuerySchema, type StockReportQuery } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { SearchField } from '@/components/form/search-field';
import { useCategories } from '@/features/categories/categories-queries';
import { CategoryFilter } from '@/features/categories/category-filter';
import { LocationFilter } from '@/features/locations/location-filter';
import { useActiveCompany } from '@/features/session/use-session';
import { StockAlertBadge } from '@/features/stock/stock-alert-badge';
import { StockAlertField } from '@/features/stock/stock-alert-field';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { namedPeriod } from './period';
import { ProductCell } from './product-cell';
import { ReportAccess, ReportFrame } from './report-frame';
import { useStockReport } from './report-queries';
import { ReportResult } from './report-result';

export function StockReportPage() {
  return (
    <ReportAccess>
      <StockReportContent />
    </ReportAccess>
  );
}

function readQuery(params: URLSearchParams): StockReportQuery {
  const parsed = stockReportQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : stockReportQuerySchema.parse({});
}

function StockReportContent() {
  const { t } = useTranslation();
  const format = useFormat();
  const { timeZone } = useActiveCompany();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readQuery(searchParams);
  const { search, categoryId, locationId, alert } = query;
  const report = useStockReport(query);
  const category = useCategories().data?.find(({ id }) => id === categoryId);

  const show = (change: Partial<StockReportQuery>) => {
    setSearchParams(toSearchParams({ ...query, ...change }));
  };

  return (
    <ReportFrame
      title={t('reports.stock.title')}
      description={t('reports.stock.description')}
      locationId={locationId}
      otherFilters={[category?.name, alert && t(`stock.alerts.${alert}`), search]}
      filters={
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <SearchField
            label={t('products.searchLabel')}
            value={search}
            onSearch={(text) => {
              show({ search: text });
            }}
          />
          <CategoryFilter
            value={categoryId}
            onChange={(id) => {
              show({ categoryId: id });
            }}
          />
          <LocationFilter
            value={locationId}
            onChange={(id) => {
              show({ locationId: id });
            }}
          />
          <StockAlertField
            value={alert}
            onChange={(filter) => {
              show({ alert: filter });
            }}
          />
        </div>
      }
    >
      <ReportResult
        label={t('reports.stock.title')}
        report={report}
        total={{ label: t('reports.stock.totalValue'), amount: report.data?.totalValue }}
        fileName={`stock-${namedPeriod('today', timeZone).to}`}
        rowKey={({ product }) => product.id}
        emptyText={t('reports.empty')}
        columns={[
          {
            key: 'product',
            header: t('stock.product'),
            render: ({ product }) => <ProductCell product={product} />,
          },
          {
            key: 'quantity',
            header: t('stock.quantity'),
            isNumeric: true,
            render: ({ product, quantity, alert: rowAlert }) => (
              <div className="flex flex-col items-end gap-1">
                {format.quantity(quantity, product.unit)}
                <StockAlertBadge alert={rowAlert} />
              </div>
            ),
          },
          {
            key: 'minimum',
            header: t('products.minimumStock'),
            isNumeric: true,
            render: ({ product, minimumStock }) => format.quantity(minimumStock, product.unit),
          },
          {
            key: 'price',
            header: t('products.purchasePrice'),
            isNumeric: true,
            render: ({ purchasePrice }) => format.price(purchasePrice),
          },
          {
            key: 'value',
            header: t('reports.stock.value'),
            isNumeric: true,
            render: ({ value }) => format.price(value),
          },
        ]}
        csvColumns={[
          { header: t('stock.product'), value: ({ product }) => product.name },
          { header: t('products.sku'), value: ({ product }) => product.sku },
          { header: t('products.category'), value: (row) => row.category },
          { header: t('stock.quantity'), value: ({ quantity }) => quantity, isNumber: true },
          { header: t('products.unit'), value: ({ product }) => product.unit },
          {
            header: t('products.minimumStock'),
            value: ({ minimumStock }) => minimumStock,
            isNumber: true,
          },
          {
            header: t('stock.alertFilter'),
            value: (row) => row.alert && t(`stock.alerts.${row.alert}`),
          },
          {
            header: t('products.purchasePrice'),
            value: ({ purchasePrice }) => purchasePrice,
            isNumber: true,
          },
          { header: t('reports.stock.value'), value: ({ value }) => value, isNumber: true },
        ]}
      />
    </ReportFrame>
  );
}
