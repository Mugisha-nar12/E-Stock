import type { Permission } from '@e-stock/contracts';
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  History,
  MapPin,
  Package,
  Tags,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';

interface NavigationItem {
  labelKey: `navigation.${'stock' | 'movements' | 'transfers' | 'products' | 'categories' | 'locations' | 'company' | 'users' | 'activity'}`;
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

/** Lists only pages that work. Each stage adds its own. */
export const navigationItems: readonly NavigationItem[] = [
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
