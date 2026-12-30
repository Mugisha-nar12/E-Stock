import {
  movementReportFieldsSchema,
  type MovementReportQuery,
  type MovementReportRow,
} from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { SearchField } from '@/components/form/search-field';
import { useCategories } from '@/features/categories/categories-queries';
import { CategoryFilter } from '@/features/categories/category-filter';
import { LocationFilter } from '@/features/locations/location-filter';
import { useActiveCompany } from '@/features/session/use-session';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { namedPeriod, type Period } from './period';
import { PeriodFilter } from './period-filter';
import { ProductCell } from './product-cell';
import { ReportAccess, ReportFrame } from './report-frame';
import { useMovementReport } from './report-queries';
import { ReportResult } from './report-result';

export function MovementReportPage() {
  return (
    <ReportAccess>
      <MovementReportContent />
    </ReportAccess>
  );
}

function readQuery(params: URLSearchParams, usual: Period): MovementReportQuery {
  const parsed = movementReportFieldsSchema.safeParse({
    ...usual,
    ...Object.fromEntries(params),
  });
  return parsed.success ? parsed.data : movementReportFieldsSchema.parse(usual);
}

const quantities = ['opening', 'received', 'left', 'closing'] as const;

function MovementReportContent() {
  const { t } = useTranslation();
  const format = useFormat();
  const { timeZone } = useActiveCompany();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readQuery(searchParams, namedPeriod('thisMonth', timeZone));
  const { from, to, search, categoryId, locationId } = query;
  const report = useMovementReport(query);
  const category = useCategories().data?.find(({ id }) => id === categoryId);

  const show = (change: Partial<MovementReportQuery>) => {
    setSearchParams(toSearchParams({ ...query, ...change }));
  };

  return (
    <ReportFrame
      title={t('reports.movements.title')}
      description={t('reports.movements.description')}
      period={{ from, to }}
      locationId={locationId}
      otherFilters={[category?.name, search]}
      filters={
        <>
          <PeriodFilter period={{ from, to }} onChange={show} />
          <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr]">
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
          </div>
        </>
      }
    >
      <ReportResult
        label={t('reports.movements.title')}
        report={report}
        fileName={`stock-movements-${from}-to-${to}`}
        rowKey={({ product }) => product.id}
        emptyText={t('reports.empty')}
        columns={[
          {
            key: 'product',
            header: t('stock.product'),
            render: ({ product }) => <ProductCell product={product} />,
          },
          ...quantities.map((name) => ({
            key: name,
            header: t(`reports.movements.${name}`),
            isNumeric: true,
            render: (row: MovementReportRow) => format.quantity(row[name], row.product.unit),
          })),
        ]}
        csvColumns={[
          { header: t('stock.product'), value: ({ product }) => product.name },
          { header: t('products.sku'), value: ({ product }) => product.sku },
          { header: t('products.unit'), value: ({ product }) => product.unit },
          ...quantities.map((name) => ({
            header: t(`reports.movements.${name}`),
            value: (row: MovementReportRow) => row[name],
            isNumber: true,
          })),
        ]}
      />
    </ReportFrame>
  );
}
