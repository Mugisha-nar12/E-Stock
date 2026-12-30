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

interface NavigationItem {
  labelKey: `navigation.${'dashboard' | 'reports' | 'stock' | 'movements' | 'transfers' | 'purchases' | 'sales' | 'products' | 'categories' | 'suppliers' | 'customers' | 'locations' | 'company' | 'users' | 'activity'}`;
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

/** Lists only pages that work. Each stage adds its own. */
export const navigationItems: readonly NavigationItem[] = [
  {
    labelKey: 'navigation.dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    permission: 'stock.view',
  },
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
  {
    labelKey: 'navigation.purchases',
    path: '/purchases',
    icon: ShoppingCart,
    permission: 'purchases.manage',
  },
  { labelKey: 'navigation.sales', path: '/sales', icon: Receipt, permission: 'sales.record' },
  {
    labelKey: 'navigation.reports',
    path: '/reports',
    icon: ChartColumn,
    permission: 'reports.view',
  },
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
];
