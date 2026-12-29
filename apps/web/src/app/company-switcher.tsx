import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import {
  Menu,
  MenuItem,
  MenuItemIndicator,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
} from '@/components/ui/menu';
import { useSwitchCompany } from '@/features/companies/use-switch-company';
import { useSession } from '@/features/session/use-session';

export function CompanySwitcher() {
  const { t } = useTranslation();
  const { activeCompany, companies } = useSession();
  const switchCompany = useSwitchCompany();
  const name = activeCompany?.name;

  return (
    <Menu
      trigger={
        <Button
          variant="ghost"
          className="min-w-0 shrink px-2"
          disabled={switchCompany.isPending}
          aria-label={
            name ? t('navigation.switchCompany', { name }) : t('navigation.chooseCompany')
          }
        >
          <span className="truncate">{name ?? t('navigation.chooseCompany')}</span>
          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
        </Button>
      }
    >
      {companies.length > 0 && (
        <>
          <MenuLabel>{t('navigation.yourCompanies')}</MenuLabel>
          <MenuRadioGroup value={activeCompany?.id ?? ''} onValueChange={switchCompany.mutate}>
            {companies.map((company) => (
              <MenuRadioItem key={company.id} value={company.id}>
                <span className="min-w-0 grow wrap-anywhere">{company.name}</span>
                <MenuItemIndicator>
                  <Check aria-hidden="true" />
                </MenuItemIndicator>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
          <MenuSeparator />
        </>
      )}
      <MenuItem asChild>
        <Link to="/companies">
          <Building2 aria-hidden="true" />
          {t('navigation.allCompanies')}
        </Link>
      </MenuItem>
    </Menu>
  );
}
