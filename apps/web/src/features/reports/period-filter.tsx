import { isPeriodInOrder, validationMessages } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { DateField } from '@/components/form/date-field';
import { Button } from '@/components/ui/button';
import { useActiveCompany } from '@/features/session/use-session';
import { namedPeriod, periodNames, type Period } from './period';

interface PeriodFilterProps {
  period: Period;
  onChange: (period: Period) => void;
}

export function PeriodFilter({ period, onChange }: PeriodFilterProps) {
  const { t } = useTranslation();
  const { timeZone } = useActiveCompany();
  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField
          label={t('period.from')}
          value={period.from}
          onChange={(from) => {
            onChange({ ...period, from });
          }}
        />
        <DateField
          label={t('period.to')}
          value={period.to}
          error={isPeriodInOrder(period) ? undefined : { message: validationMessages.periodOrder }}
          onChange={(to) => {
            onChange({ ...period, to });
          }}
        />
      </div>
      <div role="group" aria-label={t('period.shortcuts')} className="flex flex-wrap gap-2">
        {periodNames.map((name) => {
          const choice = namedPeriod(name, timeZone);
          return (
            <Button
              key={name}
              variant="secondary"
              aria-pressed={choice.from === period.from && choice.to === period.to}
              className="aria-pressed:border-primary aria-pressed:bg-primary-soft aria-pressed:text-primary-strong"
              onClick={() => {
                onChange(choice);
              }}
            >
              {t(`period.${name}`)}
            </Button>
          );
        })}
      </div>
    </div>
  );
}
