import type { TradeStatus } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';

export function TradeStatusBadge({ status }: { status: TradeStatus }) {
  const { t } = useTranslation();
  return (
    <Badge tone={status === 'CONFIRMED' ? 'success' : 'neutral'}>
      {t(`trades.statuses.${status}`)}
    </Badge>
  );
}
