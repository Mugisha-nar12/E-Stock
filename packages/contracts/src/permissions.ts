import { z } from 'zod';

export const roleSchema = z.enum(['OWNER', 'MANAGER', 'EMPLOYEE'], {
  error: 'validation.role',
});

export type Role = z.infer<typeof roleSchema>;

/** Each stage adds the permissions that its features need. */
export type Permission =
  | 'company.view'
  | 'company.update'
  /** Fill a company with suggested categories and locations. */
  | 'company.setUp'
  | 'members.manage'
  | 'locations.view'
  | 'locations.manage'
  | 'products.view'
  | 'products.manage'
  /** See what products cost the company. */
  | 'products.viewCost'
  | 'stock.view'
  /** Record stock that arrives or leaves. */
  | 'stock.record'
  /** Enter opening stock, correct a quantity after a count, and reverse entries. */
  | 'stock.correct'
  /** Request, send and receive transfers. */
  | 'transfers.record'
  /** Approve or reject what Employees request. */
  | 'transfers.approve'
  /** Record and cancel purchases, and manage suppliers. */
  | 'purchases.manage'
  /** Record sales at the usual prices, and add customers. */
  | 'sales.record'
  /** Change the price in a sale, cancel sales, and change customers. */
  | 'sales.manage'
  /** See reports about stock, movements, purchases and sales. */
  | 'reports.view'
  | 'activity.view';

const permissionsByRole: Record<Role, readonly Permission[]> = {
  OWNER: [
    'company.view',
    'company.update',
    'company.setUp',
    'members.manage',
    'locations.view',
    'locations.manage',
    'products.view',
    'products.manage',
    'products.viewCost',
    'stock.view',
    'stock.record',
    'stock.correct',
    'transfers.record',
    'transfers.approve',
    'purchases.manage',
    'sales.record',
    'sales.manage',
    'reports.view',
    'activity.view',
  ],
  MANAGER: [
    'company.view',
    'locations.view',
    'products.view',
    'products.manage',
    'products.viewCost',
    'stock.view',
    'stock.record',
    'stock.correct',
    'transfers.record',
    'transfers.approve',
    'purchases.manage',
    'sales.record',
    'sales.manage',
    'reports.view',
  ],
  EMPLOYEE: [
    'company.view',
    'locations.view',
    'products.view',
    'stock.view',
    'stock.record',
    'transfers.record',
    'sales.record',
  ],
};

/** Other roles work only in the locations assigned to them. */
export function roleSeesAllLocations(role: Role): boolean {
  return role === 'OWNER';
}

/** The API decides with this. The web app uses it only to hide what a user cannot do. */
export function roleHasPermission(role: Role, permission: Permission): boolean {
  return permissionsByRole[role].includes(permission);
}
