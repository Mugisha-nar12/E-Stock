import { Activity, CircleUser, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import { useSession } from '@/features/session/use-session';
import { useSignOut } from '@/features/session/use-sign-out';

export function UserMenu() {
  const { t } = useTranslation();
  const { user } = useSession();
  const signOut = useSignOut();

  return (
    <Menu
      trigger={
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t('navigation.userMenu', { name: user.fullName })}
        >
          <CircleUser aria-hidden="true" className="size-6" />
        </Button>
      }
    >
      <MenuLabel>
        <span className="block font-medium text-ink">{user.fullName}</span>
        {user.email}
      </MenuLabel>
      <MenuSeparator />
      <MenuItem asChild>
        <Link to="/account">
          <CircleUser aria-hidden="true" />
          {t('navigation.account')}
        </Link>
      </MenuItem>
      <MenuItem asChild>
        <Link to="/status">
          <Activity aria-hidden="true" />
          {t('navigation.status')}
        </Link>
      </MenuItem>
      <MenuItem
        disabled={signOut.isPending}
        onSelect={() => {
          signOut.mutate();
        }}
      >
        <LogOut aria-hidden="true" />
        {t('navigation.signOut')}
      </MenuItem>
    </Menu>
  );
}
