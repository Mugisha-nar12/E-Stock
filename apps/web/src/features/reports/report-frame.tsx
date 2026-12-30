import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Card } from '@/components/ui/card';
import { NoAccess } from '@/components/ui/no-access';
import { TextLink } from '@/components/ui/text-link';
import { useLocations } from '@/features/locations/locations-queries';
import { useActiveCompany, usePermission } from '@/features/session/use-session';
import { useFormat } from '@/lib/use-format';
import type { Period } from './period';

interface ReportFrameProps {
  title: string;
  description: string;
  filters: ReactNode;
  period?: Period;
  locationId: string | undefined;
  /** What else the report is limited to, for the printed page. */
  otherFilters?: (string | false | undefined)[];
  children: ReactNode;
}

/** The heading and filters of a report. On paper, one line of text replaces the filters. */
export function ReportFrame({
  title,
  description,
  filters,
  period,
  locationId,
  otherFilters = [],
  children,
}: ReportFrameProps) {
  const { t } = useTranslation();
  const { name } = useActiveCompany();
  const format = useFormat();
  const locations = useLocations();
  const location = locations.data?.find(({ id }) => id === locationId);
  const scope = [
    period && t('period.range', { from: format.day(period.from), to: format.day(period.to) }),
    location?.name ?? t('stock.allLocations'),
    ...otherFilters,
  ].filter(Boolean);

  return (
    <>
      <TextLink to="/reports" className="print:hidden">
        {t('reports.back')}
      </TextLink>
      <p className="hidden font-semibold print:block">{name}</p>
      <PageHeader title={title} description={description} />
      <p className="hidden print:block">
        {scope.join(' · ')}
        <span className="block text-sm">
          {t('reports.printedAt', { time: format.dateTime(new Date().toISOString()) })}
        </span>
      </p>
      <Card className="space-y-5 print:hidden">{filters}</Card>
      {children}
    </>
  );
}

export function ReportAccess({ children }: { children: ReactNode }) {
  return usePermission('reports.view') ? children : <NoAccess />;
}
