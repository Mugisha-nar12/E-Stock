import { roleHasPermission } from '@e-stock/contracts';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useSession } from '@/features/session/use-session';
import { cn } from '@/lib/cn';
import { navigationGroups, type NavigationItem } from './navigation';

interface MainNavigationProps {
  onNavigate?: () => void;
  /** Extra classes for the words, so the tablet sidebar can show icons only. */
  labelClassName?: string;
}

export function MainNavigation({ onNavigate, labelClassName }: MainNavigationProps) {
  const { t } = useTranslation();
  const { activeCompany } = useSession();
  const headingId = useId();
  const groups = navigationGroups
    .map(({ headingKey, items }) => ({
      headingKey,
      items: items.filter(
        ({ permission }) => activeCompany && roleHasPermission(activeCompany.role, permission),
      ),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <nav aria-label={t('navigation.label')} className="space-y-3">
      {groups.map(({ headingKey, items }) => (
        <div key={headingKey ?? 'overview'}>
          {headingKey && (
            <p
              id={`${headingId}-${headingKey}`}
              className={cn('px-3 pb-1 text-xs font-medium text-ink-muted', labelClassName)}
            >
              {t(headingKey)}
            </p>
          )}
          <ul
            className="space-y-0.5"
            {...(headingKey && { 'aria-labelledby': `${headingId}-${headingKey}` })}
          >
            {items.map((item) => (
              <li key={item.path}>
                <NavigationLink
                  item={item}
                  {...(onNavigate && { onNavigate })}
                  {...(labelClassName && { labelClassName })}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function NavigationLink({
  item: { labelKey, path, icon: Icon },
  onNavigate,
  labelClassName,
}: MainNavigationProps & { item: NavigationItem }) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={path}
      title={t(labelKey)}
      {...(onNavigate && { onClick: onNavigate })}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors pointer-fine:min-h-8',
          isActive
            ? 'bg-primary-soft text-primary-strong'
            : 'text-ink-muted hover:bg-canvas hover:text-ink',
        )
      }
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span className={cn(labelClassName)}>{t(labelKey)}</span>
    </NavLink>
  );
}
