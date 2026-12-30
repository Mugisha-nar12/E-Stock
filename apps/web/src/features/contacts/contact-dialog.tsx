import {
  contactInputSchema,
  type Contact,
  type ContactFormInput,
  type ContactInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { StatusField } from '@/components/form/status-field';
import { TextField } from '@/components/form/text-field';
import { Dialog } from '@/components/ui/dialog';
import type { ContactKind } from './contact-kind';
import { useSaveContact } from './contacts-queries';

interface ContactDialogProps {
  kind: ContactKind;
  /** Leave out to add a new one. */
  contact?: Contact;
  trigger: ReactNode;
  onSaved: (contact: Contact) => void;
}

export function ContactDialog({ kind, contact, trigger, onSaved }: ContactDialogProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog
      title={contact ? t('common.editNamed', { name: contact.name }) : t(`contacts.${kind}.add`)}
      description={t(contact ? 'contacts.editDescription' : `contacts.${kind}.addDescription`)}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
      trigger={trigger}
    >
      <ContactForm
        kind={kind}
        {...(contact && { contact })}
        onSaved={(saved) => {
          setIsOpen(false);
          onSaved(saved);
        }}
      />
    </Dialog>
  );
}

function ContactForm({ kind, contact, onSaved }: Omit<ContactDialogProps, 'trigger'>) {
  const { t } = useTranslation();
  const saveContact = useSaveContact(kind, contact?.id);
  const { register, handleSubmit, formState } = useForm<ContactFormInput, unknown, ContactInput>({
    resolver: zodResolver(contactInputSchema),
    defaultValues: {
      name: contact?.name ?? '',
      phone: contact?.phone ?? '',
      email: contact?.email ?? '',
      address: contact?.address ?? '',
      status: contact?.status ?? 'ACTIVE',
    },
  });
  const { errors } = formState;
  const submit = handleSubmit((values) => {
    saveContact.mutate(values, { onSuccess: onSaved });
  });

  return (
    <Form
      submitLabel={contact ? t('common.save') : t(`contacts.${kind}.add`)}
      isPending={saveContact.isPending}
      error={saveContact.error}
      onSubmit={(event) => {
        // The dialog can also open inside a purchase or sale, which must not be submitted.
        event.stopPropagation();
        return submit(event);
      }}
    >
      <TextField label={t('contacts.name')} error={errors.name} {...register('name')} />
      <TextField
        label={t('contacts.phone')}
        type="tel"
        isOptional
        error={errors.phone}
        {...register('phone')}
      />
      <TextField
        label={t('contacts.email')}
        type="email"
        isOptional
        error={errors.email}
        {...register('email')}
      />
      <TextField
        label={t('contacts.address')}
        isOptional
        error={errors.address}
        {...register('address')}
      />
      {contact && <StatusField error={errors.status} {...register('status')} />}
    </Form>
  );
}
