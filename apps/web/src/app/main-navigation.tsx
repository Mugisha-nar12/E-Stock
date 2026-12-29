import { NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import { navigationItems } from './navigation';

interface MainNavigationProps {
  onNavigate?: () => void;
}

export function MainNavigation({ onNavigate }: MainNavigationProps) {
  return (
    <nav aria-label="Main">
      <ul className="space-y-1">
        {navigationItems.map(({ label, path, icon: Icon }) => (
          <li key={path}>
            <NavLink
              to={path}
              end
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
              <Icon aria-hidden="true" className="size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
