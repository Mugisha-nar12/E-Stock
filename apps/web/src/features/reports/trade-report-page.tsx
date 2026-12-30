import { tradeReportFieldsSchema, type TradeReportQuery } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { SelectField } from '@/components/form/select-field';
import { TextLink } from '@/components/ui/text-link';
import { LocationFilter } from '@/features/locations/location-filter';
import { useActiveCompany } from '@/features/session/use-session';
import { tradeKinds, type TradeKind } from '@/features/trades/trade-kind';
import { toSearchParams } from '@/lib/search-params';
import { useFormat } from '@/lib/use-format';
import { namedPeriod, type Period } from './period';
import { PeriodFilter } from './period-filter';
import { ProductCell } from './product-cell';
import { ReportAccess, ReportFrame } from './report-frame';
import { useTradeProductReport, useTradeReport } from './report-queries';
import { ReportResult } from './report-result';

export function PurchaseReportPage() {
  return <TradeReportPage kind="purchase" />;
}

export function SalesReportPage() {
  return <TradeReportPage kind="sale" />;
}

function TradeReportPage({ kind }: { kind: TradeKind }) {
  return (
    <ReportAccess>
      <TradeReportContent key={kind} kind={kind} />
    </ReportAccess>
  );
}

function readQuery(params: URLSearchParams, usual: Period): TradeReportQuery {
  const parsed = tradeReportFieldsSchema.safeParse({ ...usual, ...Object.fromEntries(params) });
  return parsed.success ? parsed.data : tradeReportFieldsSchema.parse(usual);
}

function TradeReportContent({ kind }: { kind: TradeKind }) {
  const { t } = useTranslation();
  const { timeZone } = useActiveCompany();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = readQuery(searchParams, namedPeriod('thisMonth', timeZone));
  const { from, to, locationId } = query;
  const view = searchParams.get('view') === 'products' ? 'products' : undefined;

  const show = (change: Partial<TradeReportQuery> & { view?: string | undefined }) => {
    setSearchParams(toSearchParams({ ...query, view, ...change }));
  };
  const Result = view === 'products' ? ProductTotals : TradeRows;

  return (
    <ReportFrame
      title={t(`reports.${kind}.title`)}
      description={t(`reports.${kind}.description`)}
      period={{ from, to }}
      locationId={locationId}
      filters={
        <>
          <PeriodFilter period={{ from, to }} onChange={show} />
          <div className="grid gap-4 sm:grid-cols-2">
            <LocationFilter
              value={locationId}
              onChange={(id) => {
                show({ locationId: id });
              }}
            />
            <SelectField
              label={t('reports.view')}
              value={view ?? ''}
              onChange={(event) => {
                show({ view: event.target.value });
              }}
            >
              <option value="">{t(`reports.${kind}.each`)}</option>
              <option value="products">{t('reports.perProduct')}</option>
            </SelectField>
          </div>
        </>
      }
    >
      <Result kind={kind} query={query} />
    </ReportFrame>
  );
}

interface ResultProps {
  kind: TradeKind;
  query: TradeReportQuery;
}

function TradeRows({ kind, query }: ResultProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const report = useTradeReport(kind, query);
  const contactHeader = t(`reports.${kind}.contact`);
  return (
    <ReportResult
      label={t(`reports.${kind}.title`)}
      report={report}
      total={{ label: t('trades.total'), amount: report.data?.total }}
      fileName={`${t(`reports.${kind}.fileName`)}-${query.from}-to-${query.to}`}
      rowKey={({ id }) => id}
      emptyText={t(`reports.${kind}.empty`)}
      columns={[
        {
          key: 'reference',
          header: t(`trades.${kind}.one`),
          render: ({ id, reference }) => (
            <TextLink to={`${tradeKinds[kind].path}/${id}`}>{reference}</TextLink>
          ),
        },
        {
          key: 'date',
          header: t('trades.date'),
          render: ({ date }) => <time dateTime={date}>{format.day(date)}</time>,
        },
        {
          key: 'contact',
          header: contactHeader,
          render: ({ contactName }) => contactName ?? t('common.notGiven'),
        },
        {
          key: 'location',
          header: t('stock.location'),
          render: ({ locationName }) => locationName,
        },
        {
          key: 'total',
          header: t('trades.total'),
          isNumeric: true,
          render: ({ total }) => format.price(total),
        },
      ]}
      csvColumns={[
        { header: t(`trades.${kind}.one`), value: ({ reference }) => reference },
        { header: t('trades.date'), value: ({ date }) => date },
        { header: contactHeader, value: ({ contactName }) => contactName },
        {
          header: t(`trades.${kind}.invoiceNumber`),
          value: ({ invoiceNumber }) => invoiceNumber,
        },
        { header: t('stock.location'), value: ({ locationName }) => locationName },
        { header: t('trades.total'), value: ({ total }) => total, isNumber: true },
      ]}
    />
  );
}

function ProductTotals({ kind, query }: ResultProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const report = useTradeProductReport(kind, query);
  return (
    <ReportResult
      label={t(`reports.${kind}.title`)}
      report={report}
      total={{ label: t('trades.total'), amount: report.data?.total }}
      fileName={`${t(`reports.${kind}.fileName`)}-products-${query.from}-to-${query.to}`}
      rowKey={({ product }) => product.id}
      emptyText={t(`reports.${kind}.empty`)}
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
          render: ({ product, quantity }) => format.quantity(quantity, product.unit),
        },
        {
          key: 'total',
          header: t('trades.total'),
          isNumeric: true,
          render: ({ total }) => format.price(total),
        },
      ]}
      csvColumns={[
        { header: t('stock.product'), value: ({ product }) => product.name },
        { header: t('products.sku'), value: ({ product }) => product.sku },
        { header: t('stock.quantity'), value: ({ quantity }) => quantity, isNumber: true },
        { header: t('products.unit'), value: ({ product }) => product.unit },
        { header: t('trades.total'), value: ({ total }) => total, isNumber: true },
      ]}
    />
  );
}
