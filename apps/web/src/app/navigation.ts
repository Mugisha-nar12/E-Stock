import type { Permission } from '@e-stock/contracts';
import { Building2, Users, type LucideIcon } from 'lucide-react';

interface NavigationItem {
  labelKey: 'navigation.company' | 'navigation.users';
  path: string;
  icon: LucideIcon;
  permission: Permission;
}

/** Lists only pages that work. Each stage adds its own. */
export const navigationItems: readonly NavigationItem[] = [
  {
    labelKey: 'navigation.company',
    path: '/company',
    icon: Building2,
    permission: 'company.view',
  },
  { labelKey: 'navigation.users', path: '/users', icon: Users, permission: 'members.manage' },
];
