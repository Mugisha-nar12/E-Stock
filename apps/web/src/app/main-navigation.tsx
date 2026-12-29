import { roleHasPermission } from '@e-stock/contracts';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useSession } from '@/features/session/use-session';
import { cn } from '@/lib/cn';
import { navigationItems } from './navigation';

interface MainNavigationProps {
  onNavigate?: () => void;
  /** Extra classes for the words, so the tablet sidebar can show icons only. */
  labelClassName?: string;
}

export function MainNavigation({ onNavigate, labelClassName }: MainNavigationProps) {
  const { t } = useTranslation();
  const { activeCompany } = useSession();
  const items = navigationItems.filter(
    ({ permission }) => activeCompany && roleHasPermission(activeCompany.role, permission),
  );

  return (
    <nav aria-label={t('navigation.label')}>
      <ul className="space-y-1">
        {items.map(({ labelKey, path, icon: Icon }) => (
          <li key={path}>
            <NavLink
              to={path}
              title={t(labelKey)}
              {...(onNavigate && { onClick: onNavigate })}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium',
                  isActive
                    ? 'bg-primary-soft text-primary-strong'
                    : 'text-ink-muted hover:bg-canvas hover:text-ink',
                )
              }
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              <span className={cn(labelClassName)}>{t(labelKey)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
