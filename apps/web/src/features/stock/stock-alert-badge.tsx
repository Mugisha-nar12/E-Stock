import type { StockAlert } from '@e-stock/contracts';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';

export function StockAlertBadge({ alert }: { alert: StockAlert | null }) {
  const { t } = useTranslation();
  return (
    alert && (
      <Badge tone={alert === 'OUT' ? 'danger' : 'warning'}>
        <TriangleAlert aria-hidden="true" />
        {t(`stock.alerts.${alert}`)}
      </Badge>
    )
  );
}
