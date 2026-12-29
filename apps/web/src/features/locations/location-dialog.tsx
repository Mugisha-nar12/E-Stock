import {
  locationInputSchema,
  locationTypeSchema,
  type Location,
  type LocationFormInput,
  type LocationInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { StatusField } from '@/components/form/status-field';
import { TextField } from '@/components/form/text-field';
import { Dialog } from '@/components/ui/dialog';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useMembers } from '@/features/users/users-queries';
import { useSaveLocation } from './locations-queries';

interface LocationDialogProps {
  /** Leave out to add a new location. */
  location?: Location;
  trigger: ReactNode;
  onSaved: (name: string) => void;
}

export function LocationDialog({ location, trigger, onSaved }: LocationDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={location ? t('common.editNamed', { name: location.name }) : t('locations.add')}
      description={t(location ? 'locations.editDescription' : 'locations.addDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={trigger}
    >
      <LocationForm
        {...(location && { location })}
        onSaved={(name) => {
          setIsOpen(false);
          onSaved(name);
        }}
      />
    </Dialog>
  );
}

type LocationFormProps = Pick<LocationDialogProps, 'location' | 'onSaved'>;

function LocationForm({ location, onSaved }: LocationFormProps) {
  const { t } = useTranslation();
  const members = useMembers();
  const saveLocation = useSaveLocation(location?.id);
  const { register, handleSubmit, formState } = useForm<LocationFormInput, unknown, LocationInput>({
    resolver: zodResolver(locationInputSchema),
    defaultValues: {
      name: location?.name ?? '',
      code: location?.code ?? '',
      type: location?.type ?? 'SHOP',
      address: location?.address ?? '',
      managerMembershipId: location?.manager?.membershipId ?? '',
      status: location?.status ?? 'ACTIVE',
    },
  });
  const { errors } = formState;

  // The list of people must be there first, or the saved person in charge would not be selected.
  if (members.isPending) {
    return <Loading />;
  }
  if (members.isLoadingError) {
    return <LoadError error={members.error} onRetry={() => void members.refetch()} />;
  }

  return (
    <Form
      submitLabel={t(location ? 'common.save' : 'locations.add')}
      isPending={saveLocation.isPending}
      error={saveLocation.error}
      onSubmit={handleSubmit((values) => {
        saveLocation.mutate(values, {
          onSuccess: ({ name }) => {
            onSaved(name);
          },
        });
      })}
    >
      <TextField label={t('locations.name')} error={errors.name} {...register('name')} />
      <TextField
        label={t('locations.code')}
        hint={t('locations.codeHint')}
        error={errors.code}
        {...register('code')}
      />
      <SelectField label={t('locations.type')} error={errors.type} {...register('type')}>
        {locationTypeSchema.options.map((type) => (
          <option key={type} value={type}>
            {t(`locations.types.${type}`)}
          </option>
        ))}
      </SelectField>
      <TextField
        label={t('locations.address')}
        isOptional
        error={errors.address}
        {...register('address')}
      />
      <SelectField
        label={t('locations.manager')}
        hint={t('locations.managerHint')}
        error={errors.managerMembershipId}
        {...register('managerMembershipId')}
      >
        <option value="">{t('locations.noManager')}</option>
        {members.data
          .filter(({ id, status }) => status === 'ACTIVE' || id === location?.manager?.membershipId)
          .map(({ id, fullName }) => (
            <option key={id} value={id}>
              {fullName}
            </option>
          ))}
      </SelectField>
      {location && <StatusField error={errors.status} {...register('status')} />}
    </Form>
  );
}
