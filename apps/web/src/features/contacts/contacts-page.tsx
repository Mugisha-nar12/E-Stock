import {
  contactQuerySchema,
  recordStatusSchema,
  type Contact,
  type ContactQuery,
} from '@e-stock/contracts';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { SearchField } from '@/components/form/search-field';
import { StatusField } from '@/components/form/status-field';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataList } from '@/components/ui/data-list';
import { EditButton } from '@/components/ui/edit-button';
import { LoadError } from '@/components/ui/load-error';
import { Loading } from '@/components/ui/loading';
import { NoAccess } from '@/components/ui/no-access';
import { Pagination } from '@/components/ui/pagination';
import { SuccessNotice } from '@/components/ui/success-notice';
import { usePermission } from '@/features/session/use-session';
import { toSearchParams } from '@/lib/search-params';
import { ContactDialog } from './contact-dialog';
import { contactKinds, type ContactKind } from './contact-kind';
import { useContacts } from './contacts-queries';

export function SuppliersPage() {
  return <ContactsPage kind="supplier" />;
}

export function CustomersPage() {
  return <ContactsPage kind="customer" />;
}

function ContactsPage({ kind }: { kind: ContactKind }) {
  // The key gives each list its own search field and message.
  return usePermission(contactKinds[kind].add) ? <Contacts key={kind} kind={kind} /> : <NoAccess />;
}

/** The address holds the filters, so that Back, reload and shared links keep them. */
function readQuery(params: URLSearchParams): ContactQuery {
  const parsed = contactQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : contactQuerySchema.parse({});
}

function Contacts({ kind }: { kind: ContactKind }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [savedName, setSavedName] = useState<string | null>(null);
  const query = readQuery(searchParams);
  const contacts = useContacts(kind, query);
  const showSaved = ({ name }: Contact) => {
    setSavedName(name);
  };
  const showContacts = (change: Partial<ContactQuery>) => {
    const { status, ...next } = { ...query, page: 1, ...change };
    setSearchParams(toSearchParams({ ...next, ...(status !== 'ACTIVE' && { status }) }));
  };

  return (
    <>
      <PageHeader
        title={t(`contacts.${kind}.title`)}
        description={t(`contacts.${kind}.description`)}
        action={
          <ContactDialog
            kind={kind}
            trigger={
              <Button>
                <Plus aria-hidden="true" className="size-4" />
                {t(`contacts.${kind}.add`)}
              </Button>
            }
            onSaved={showSaved}
          />
        }
      />
      {savedName && <SuccessNotice message={t('contacts.saved', { name: savedName })} />}
      <Card className="space-y-5">
        <div className="grid items-end gap-4 md:grid-cols-[2fr_1fr]">
          <SearchField
            label={t('contacts.searchLabel')}
            value={query.search}
            onSearch={(search) => {
              showContacts({ search });
            }}
          />
          <StatusField
            value={query.status}
            onChange={(event) => {
              showContacts({ status: recordStatusSchema.parse(event.target.value) });
            }}
          />
        </div>
        {contacts.isPending && <Loading />}
        {contacts.isLoadingError && (
          <LoadError error={contacts.error} onRetry={() => void contacts.refetch()} />
        )}
        {contacts.data?.total === 0 && (
          <p role="status" className="text-ink-muted">
            {t(searchParams.size > 0 ? 'contacts.noMatches' : `contacts.${kind}.empty`)}
          </p>
        )}
        {contacts.data && contacts.data.total > 0 && (
          <div className="space-y-4" aria-busy={contacts.isPlaceholderData}>
            <ContactList kind={kind} contacts={contacts.data.items} onSaved={showSaved} />
            <Pagination
              page={query.page}
              total={contacts.data.total}
              onChange={(page) => {
                showContacts({ page });
              }}
            />
          </div>
        )}
      </Card>
    </>
  );
}

interface ContactListProps {
  kind: ContactKind;
  contacts: Contact[];
  onSaved: (contact: Contact) => void;
}

function ContactList({ kind, contacts, onSaved }: ContactListProps) {
  const { t } = useTranslation();
  const canChange = usePermission(contactKinds[kind].change);
  return (
    <DataList
      label={t(`contacts.${kind}.title`)}
      rows={contacts}
      rowKey={({ id }) => id}
      columns={[
        {
          key: 'name',
          header: t('contacts.name'),
          render: ({ name, address }) => (
            <>
              {name}
              {address && (
                <span className="block text-sm font-normal text-ink-muted">{address}</span>
              )}
            </>
          ),
        },
        {
          key: 'phone',
          header: t('contacts.phone'),
          render: ({ phone }) => phone ?? t('common.notGiven'),
        },
        {
          key: 'email',
          header: t('contacts.email'),
          render: ({ email }) => (
            <span className="wrap-anywhere">{email ?? t('common.notGiven')}</span>
          ),
        },
      ]}
      {...(canChange && {
        actions: {
          header: t('common.actions'),
          render: (contact: Contact) => (
            <ContactDialog
              kind={kind}
              contact={contact}
              trigger={<EditButton name={contact.name} />}
              onSaved={onSaved}
            />
          ),
        },
      })}
    />
  );
}
