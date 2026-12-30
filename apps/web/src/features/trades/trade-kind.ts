import type { Permission } from '@e-stock/contracts';
import type { ContactKind } from '@/features/contacts/contact-kind';

/** Purchases and sales use the same screens, with their own texts and permissions. */
export type TradeKind = 'purchase' | 'sale';

export const tradeKinds = {
  purchase: { path: '/purchases', contact: 'supplier', record: 'purchases.manage' },
  sale: { path: '/sales', contact: 'customer', record: 'sales.record' },
} as const satisfies Record<TradeKind, { path: string; contact: ContactKind; record: Permission }>;
