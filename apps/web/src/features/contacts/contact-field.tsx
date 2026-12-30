import type { Contact } from '@e-stock/contracts';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldProps } from '@/components/form/field';
import { SearchField } from '@/components/form/search-field';
import { useValidationText } from '@/components/form/use-validation-text';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { ContactDialog } from './contact-dialog';
import type { ContactKind } from './contact-kind';
import { useContacts } from './contacts-queries';

interface ContactFieldProps extends Pick<FieldProps, 'error'> {
  kind: ContactKind;
  value: Contact | null;
  onChange: (contact: Contact | null) => void;
}

/** Chooses a supplier or customer from the list, or adds a new one without leaving the form. */
export function ContactField({ kind, value, error, onChange }: ContactFieldProps) {
  const { t } = useTranslation();
  const validationText = useValidationText();
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="space-y-2">
      <p id={labelId} className="text-sm font-medium">
        {t(`contacts.${kind}.one`)}{' '}
        <span className="font-normal text-ink-muted">{`(${t('common.optional')})`}</span>
      </p>
      <p role="status" className={value ? 'font-medium wrap-anywhere' : 'text-ink-muted'}>
        {value?.name ?? t('contacts.noneChosen')}
      </p>
      <div className="flex flex-wrap gap-2">
        <ContactPicker kind={kind} onChoose={onChange} />
        <ContactDialog
          kind={kind}
          trigger={<Button variant="secondary">{t(`contacts.${kind}.new`)}</Button>}
          onSaved={onChange}
        />
        {value && (
          <Button
            variant="ghost"
            onClick={() => {
              onChange(null);
            }}
          >
            {t(`contacts.${kind}.remove`)}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {validationText(error.message)}
        </p>
      )}
    </div>
  );
}

interface ContactPickerProps {
  kind: ContactKind;
  onChoose: (contact: Contact) => void;
}

function ContactPicker({ kind, onChoose }: ContactPickerProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={t(`contacts.${kind}.choose`)}
      description={t(`contacts.${kind}.chooseDescription`)}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={<Button variant="secondary">{t(`contacts.${kind}.choose`)}</Button>}
    >
      <div className="space-y-5">
        <ContactSearch
          kind={kind}
          onChoose={(contact) => {
            setIsOpen(false);
            onChoose(contact);
          }}
        />
      </div>
    </Dialog>
  );
}

function ContactSearch({ kind, onChoose }: ContactPickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const contacts = useContacts(kind, { search, status: 'ACTIVE', page: 1 });
  return (
    <>
      <SearchField label={t('contacts.searchLabel')} value={search} onSearch={setSearch} />
      {contacts.isPending && <Loading />}
      {contacts.isLoadingError && (
        <LoadError error={contacts.error} onRetry={() => void contacts.refetch()} />
      )}
      {contacts.data?.total === 0 && (
        <p role="status">{t(search ? 'contacts.noMatches' : `contacts.${kind}.empty`)}</p>
      )}
      {contacts.data && contacts.data.total > 0 && (
        <ul className="divide-y divide-line" aria-busy={contacts.isPlaceholderData}>
          {contacts.data.items.map((contact) => (
            <li key={contact.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0 wrap-anywhere">
                <p className="font-medium">{contact.name}</p>
                {contact.phone && <p className="text-sm text-ink-muted">{contact.phone}</p>}
              </div>
              <Button
                variant="secondary"
                aria-label={t('contacts.chooseNamed', { name: contact.name })}
                onClick={() => {
                  onChoose(contact);
                }}
              >
                {t('contacts.chooseShort')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {contacts.data && contacts.data.total > contacts.data.items.length && (
        <p className="text-sm text-ink-muted">
          {t('contacts.firstResults', {
            shown: contacts.data.items.length,
            total: contacts.data.total,
          })}
        </p>
      )}
    </>
  );
}
