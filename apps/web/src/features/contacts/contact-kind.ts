import type { Permission } from '@e-stock/contracts';

/** Suppliers and customers use the same screens, with their own texts and permissions. */
export type ContactKind = 'supplier' | 'customer';

export const contactKinds = {
  supplier: { path: '/suppliers', add: 'purchases.manage', change: 'purchases.manage' },
  customer: { path: '/customers', add: 'sales.record', change: 'sales.manage' },
} as const satisfies Record<ContactKind, { path: string; add: Permission; change: Permission }>;
