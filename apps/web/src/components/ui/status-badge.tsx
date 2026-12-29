import type { RecordStatus } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { Badge } from './badge';

export function StatusBadge({ status }: { status: RecordStatus }) {
  const { t } = useTranslation();
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'neutral'}>{t(`recordStatus.${status}`)}</Badge>
  );
}
