import type { Location } from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList, type Column } from '@/components/ui/data-list';
import { EditButton } from '@/components/ui/edit-button';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { StatusBadge } from '@/components/ui/status-badge';
import { SuccessNotice } from '@/components/ui/success-notice';
import { usePermission } from '@/features/session/use-session';
import { LocationDialog } from './location-dialog';
import { useLocations } from './locations-queries';

export function LocationsPage() {
  const { t } = useTranslation();
  const canManage = usePermission('locations.manage');
  const locations = useLocations();
  const [savedName, setSavedName] = useState<string | null>(null);

  return (
    <>
      <PageHeader
        title={t('locations.title')}
        description={t(canManage ? 'locations.description' : 'locations.descriptionAssigned')}
        action={
          canManage && (
            <LocationDialog
              trigger={
                <Button>
                  <Plus aria-hidden="true" className="size-4" />
                  {t('locations.add')}
                </Button>
              }
              onSaved={setSavedName}
            />
          )
        }
      />
      {savedName && <SuccessNotice message={t('locations.saved', { name: savedName })} />}
      <Card>
        {locations.isPending && <Loading />}
        {locations.isLoadingError && (
          <LoadError error={locations.error} onRetry={() => void locations.refetch()} />
        )}
        {locations.data?.length === 0 && (
          <p className="text-ink-muted">
            {t(canManage ? 'locations.empty' : 'locations.emptyAssigned')}
          </p>
        )}
        {locations.data && locations.data.length > 0 && (
          <LocationList locations={locations.data} canManage={canManage} onSaved={setSavedName} />
        )}
      </Card>
    </>
  );
}

interface LocationListProps {
  locations: Location[];
  canManage: boolean;
  onSaved: (name: string) => void;
}

function LocationList({ locations, canManage, onSaved }: LocationListProps) {
  const { t } = useTranslation();
  const columns: [Column<Location>, ...Column<Location>[]] = [
    {
      key: 'name',
      header: t('locations.name'),
      render: ({ name, code, address }) => (
        <>
          {name}
          <span className="block text-sm font-normal text-ink-muted">
            {address ? `${code} · ${address}` : code}
          </span>
        </>
      ),
    },
    {
      key: 'type',
      header: t('locations.type'),
      render: ({ type }) => t(`locations.types.${type}`),
    },
    {
      key: 'manager',
      header: t('locations.manager'),
      render: ({ manager }) => manager?.fullName ?? t('locations.noManager'),
    },
    {
      key: 'status',
      header: t('common.status'),
      render: ({ status }) => <StatusBadge status={status} />,
    },
  ];

  return (
    <DataList
      label={t('locations.title')}
      rows={locations}
      rowKey={({ id }) => id}
      columns={columns}
      {...(canManage && {
        actions: {
          header: t('common.actions'),
          render: (location: Location) => (
            <LocationDialog
              location={location}
              trigger={<EditButton name={location.name} />}
              onSaved={onSaved}
            />
          ),
        },
      })}
    />
  );
}
