import {
  isPeriodInOrder,
  stockTransactionTypeSchema,
  validationMessages,
  type StockMovementQuery,
} from '@e-stock/contracts';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { DateField } from '@/components/form/date-field';
import { SelectField } from '@/components/form/select-field';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { SuccessNotice } from '@/components/ui/success-notice';
import { TextLink } from '@/components/ui/text-link';
import { LocationFilter } from '@/features/locations/location-filter';
import { toSearchParams } from '@/lib/search-params';
import { MovementHistory } from './movement-history';
import { readMovementQuery } from './stock-filters';

export function MovementsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isReversed, setIsReversed] = useState(false);
  const { type, locationId, from, to, page } = readMovementQuery(searchParams);
  const query = { type, locationId, from, to, page };
  const isFiltered = Boolean(type ?? locationId ?? from ?? to);

  const showMovements = (change: Partial<StockMovementQuery>) => {
    setSearchParams(toSearchParams({ ...query, page: 1, ...change }));
  };

  return (
    <>
      <PageHeader title={t('movements.title')} description={t('movements.description')} />
      {isReversed && <SuccessNotice message={t('movements.reversedMessage')} />}
      <Card className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <LocationFilter
            value={locationId}
            onChange={(id) => {
              showMovements({ locationId: id });
            }}
          />
          <SelectField
            label={t('movements.type')}
            value={type ?? ''}
            onChange={(event) => {
              const { data } = stockTransactionTypeSchema.safeParse(event.target.value);
              showMovements({ type: data });
            }}
          >
            <option value="">{t('movements.allTypes')}</option>
            {stockTransactionTypeSchema.options.map((option) => (
              <option key={option} value={option}>
                {t(`movements.types.${option}`)}
              </option>
            ))}
          </SelectField>
          <DateField
            label={t('period.from')}
            value={from ?? ''}
            onChange={(day) => {
              showMovements({ from: day });
            }}
          />
          <DateField
            label={t('period.to')}
            value={to ?? ''}
            error={isPeriodInOrder(query) ? undefined : { message: validationMessages.periodOrder }}
            onChange={(day) => {
              showMovements({ to: day });
            }}
          />
        </div>
        {isFiltered && <TextLink to="/movements">{t('movements.clearFilters')}</TextLink>}
        <MovementHistory
          query={query}
          onPageChange={(next) => {
            showMovements({ page: next });
          }}
          onReversed={() => {
            setIsReversed(true);
          }}
          emptyText={t(isFiltered ? 'movements.noMatches' : 'movements.empty')}
        />
      </Card>
    </>
  );
}
