import { Activity, type LucideIcon } from 'lucide-react';

interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

/** Lists only pages that work. Each stage adds its own. */
export const navigationItems: readonly NavigationItem[] = [
  { label: 'System status', path: '/', icon: Activity },
];
