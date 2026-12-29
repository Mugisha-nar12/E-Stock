import { roleSeesAllLocations, type Location, type Member, type Role } from '@e-stock/contracts';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { RoleField } from '@/components/form/role-field';
import { Dialog } from '@/components/ui/dialog';
import { EditButton } from '@/components/ui/edit-button';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { useLocations } from '@/features/locations/locations-queries';
import { useUpdateMember } from './users-queries';

interface EditMemberDialogProps {
  member: Member;
  onUpdated: (name: string) => void;
}

export function EditMemberDialog({ member, onUpdated }: EditMemberDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const name = member.fullName;

  return (
    <Dialog
      title={t('users.editTitle', { name })}
      description={t('users.editDescription')}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<EditButton name={name} />}
    >
      <EditMemberForm
        member={member}
        onUpdated={() => {
          setIsOpen(false);
          onUpdated(name);
        }}
      />
    </Dialog>
  );
}

interface MemberValues {
  role: Role;
  hasAccess: boolean;
  locationIds: string[];
}

interface EditMemberFormProps {
  member: Member;
  onUpdated: () => void;
}

function EditMemberForm(props: EditMemberFormProps) {
  const locations = useLocations();
  // The locations must be there first, or the assigned ones would not be ticked.
  if (locations.isPending) {
    return <Loading />;
  }
  if (locations.isLoadingError) {
    return <LoadError error={locations.error} onRetry={() => void locations.refetch()} />;
  }
  return <MemberFields {...props} locations={locations.data} />;
}

function MemberFields({
  member,
  onUpdated,
  locations,
}: EditMemberFormProps & { locations: Location[] }) {
  const { t } = useTranslation();
  const accessId = useId();
  const updateMember = useUpdateMember(member.id);
  const { register, handleSubmit, control } = useForm<MemberValues>({
    defaultValues: {
      role: member.role,
      hasAccess: member.status === 'ACTIVE',
      locationIds: member.locationIds,
    },
  });
  const selectedRole = useWatch({ control, name: 'role' });

  return (
    <Form
      submitLabel={t('common.save')}
      isPending={updateMember.isPending}
      error={updateMember.error}
      onSubmit={handleSubmit(({ role, hasAccess, locationIds }) => {
        updateMember.mutate(
          { role, status: hasAccess ? 'ACTIVE' : 'INACTIVE', locationIds },
          { onSuccess: onUpdated },
        );
      })}
    >
      <RoleField selectedRole={selectedRole} {...register('role')} />
      {!roleSeesAllLocations(selectedRole) && (
        <fieldset>
          <legend className="text-sm font-medium">{t('users.locations')}</legend>
          <p className="text-sm text-ink-muted">
            {t(locations.length > 0 ? 'users.locationsHint' : 'users.noLocations')}
          </p>
          {locations.map(({ id, name, status }) => (
            <label key={id} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                value={id}
                className="size-5 shrink-0 accent-primary"
                {...register('locationIds')}
              />
              <span className="wrap-anywhere">
                {name}
                {status === 'INACTIVE' && ` (${t('recordStatus.INACTIVE')})`}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div>
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            aria-describedby={accessId}
            {...register('hasAccess')}
          />
          {t('users.hasAccess')}
        </label>
        <p id={accessId} className="text-sm text-ink-muted">
          {t('users.hasAccessHint')}
        </p>
      </div>
    </Form>
  );
}
