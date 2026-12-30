import type { Permission } from '@e-stock/contracts';
import {
  ArrowLeftRight,
  Boxes,
  ChartColumn,
  Building2,
  Contact,
  Factory,
  History,
  LayoutDashboard,
  MapPin,
  Package,
  Receipt,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavigationItem {
  labelKey: `navigation.${'dashboard' | 'reports' | 'stock' | 'movements' | 'transfers' | 'purchases' | 'sales' | 'products' | 'categories' | 'suppliers' | 'customers' | 'locations' | 'company' | 'users' | 'activity'}`;
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

interface NavigationGroup {
  /** The first group has no heading. */
  headingKey?: `navigation.${'stockGroup' | 'tradeGroup' | 'catalogueGroup' | 'companyGroup'}`;
  items: readonly NavigationItem[];
}

/** Lists only pages that work, grouped by the job they belong to. */
export const navigationGroups: readonly NavigationGroup[] = [
  {
    items: [
      {
        labelKey: 'navigation.dashboard',
        path: '/dashboard',
        icon: LayoutDashboard,
        permission: 'stock.view',
      },
      {
        labelKey: 'navigation.reports',
        path: '/reports',
        icon: ChartColumn,
        permission: 'reports.view',
      },
    ],
  },
  {
    headingKey: 'navigation.stockGroup',
    items: [
      { labelKey: 'navigation.stock', path: '/stock', icon: Boxes, permission: 'stock.view' },
      {
        labelKey: 'navigation.movements',
        path: '/movements',
        icon: ArrowLeftRight,
        permission: 'stock.view',
      },
      {
        labelKey: 'navigation.transfers',
        path: '/transfers',
        icon: Truck,
        permission: 'transfers.record',
      },
    ],
  },
  {
    headingKey: 'navigation.tradeGroup',
    items: [
      {
        labelKey: 'navigation.purchases',
        path: '/purchases',
        icon: ShoppingCart,
        permission: 'purchases.manage',
      },
      { labelKey: 'navigation.sales', path: '/sales', icon: Receipt, permission: 'sales.record' },
      {
        labelKey: 'navigation.suppliers',
        path: '/suppliers',
        icon: Factory,
        permission: 'purchases.manage',
      },
      {
        labelKey: 'navigation.customers',
        path: '/customers',
        icon: Contact,
        permission: 'sales.record',
      },
    ],
  },
  {
    headingKey: 'navigation.catalogueGroup',
    items: [
      {
        labelKey: 'navigation.products',
        path: '/products',
        icon: Package,
        permission: 'products.view',
      },
      {
        labelKey: 'navigation.categories',
        path: '/categories',
        icon: Tags,
        permission: 'products.manage',
      },
    ],
  },
  {
    headingKey: 'navigation.companyGroup',
    items: [
      {
        labelKey: 'navigation.locations',
        path: '/locations',
        icon: MapPin,
        permission: 'locations.view',
      },
      {
        labelKey: 'navigation.company',
        path: '/company',
        icon: Building2,
        permission: 'company.view',
      },
      { labelKey: 'navigation.users', path: '/users', icon: Users, permission: 'members.manage' },
      {
        labelKey: 'navigation.activity',
        path: '/activity',
        icon: History,
        permission: 'activity.view',
      },
    ],
  },
];
