import type { CompanyAccess } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClassName } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorNotice } from '@/components/ui/error-notice';
import { useSession } from '@/features/session/use-session';
import { useErrorText } from '@/lib/use-error-text';
import { useSwitchCompany } from './use-switch-company';

export function CompaniesPage() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { companies } = useSession();
  const switchCompany = useSwitchCompany();

  return (
    <>
      <PageHeader
        title={t('companies.title')}
        description={t('companies.description')}
        action={
          <Link to="/companies/new" className={buttonClassName({ variant: 'primary' })}>
            <Plus aria-hidden="true" className="size-4" />
            {t('companies.create')}
          </Link>
        }
      />
      {switchCompany.error && (
        <ErrorNotice title={t('errors.title')} message={errorText(switchCompany.error)} />
      )}
      {companies.length === 0 ? (
        <Card className="space-y-1">
          <h2 className="font-semibold">{t('companies.emptyTitle')}</h2>
          <p className="text-ink-muted">{t('companies.emptyText')}</p>
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {companies.map((company) => (
            <li key={company.id}>
              <CompanyCard
                company={company}
                isDisabled={switchCompany.isPending}
                onOpen={() => {
                  switchCompany.mutate(company.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface CompanyCardProps {
  company: CompanyAccess;
  isDisabled: boolean;
  onOpen: () => void;
}

function CompanyCard({ company: { id, name, role }, isDisabled, onOpen }: CompanyCardProps) {
  const { t } = useTranslation();
  const { activeCompany } = useSession();
  return (
    <Card className="flex h-full items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-semibold wrap-anywhere">{name}</h2>
        <p className="text-sm text-ink-muted">{t(`roles.${role}`)}</p>
      </div>
      {activeCompany?.id === id ? (
        <Badge tone="success" className="shrink-0">
          {t('companies.current')}
        </Badge>
      ) : (
        <Button
          variant="secondary"
          disabled={isDisabled}
          aria-label={t('companies.open', { name })}
          onClick={onOpen}
        >
          {t('companies.openShort')}
        </Button>
      )}
    </Card>
  );
}
