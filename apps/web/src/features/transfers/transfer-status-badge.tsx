import type { TransferStatus } from '@e-stock/contracts';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';

const tones: Record<TransferStatus, ComponentProps<typeof Badge>['tone']> = {
  PENDING_APPROVAL: 'neutral',
  APPROVED: 'primary',
  IN_TRANSIT: 'primary',
  RECEIVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
};

export function TransferStatusBadge({ status }: { status: TransferStatus }) {
  const { t } = useTranslation();
  return <Badge tone={tones[status]}>{t(`transfers.statuses.${status}`)}</Badge>;
}
