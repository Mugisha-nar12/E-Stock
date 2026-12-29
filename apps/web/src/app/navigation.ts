import type { Permission } from '@e-stock/contracts';
import { Building2, MapPin, Package, Tags, Users, type LucideIcon } from 'lucide-react';

interface NavigationItem {
  labelKey: `navigation.${'products' | 'categories' | 'locations' | 'company' | 'users'}`;
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

/** Lists only pages that work. Each stage adds its own. */
export const navigationItems: readonly NavigationItem[] = [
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
];
