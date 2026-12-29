import {
  companyProfileSchema,
  type CompanyProfile,
  type CompanyProfileInput,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { SelectField } from '@/components/form/select-field';
import { TextField } from '@/components/form/text-field';
import { browserTimeZone, listCurrencies, listTimeZones } from './company-options';

interface CompanyFormProps {
  company?: CompanyProfile;
  submitLabel: string;
  isPending: boolean;
  error: Error | null;
  onSubmit: (profile: CompanyProfile) => void;
}

export function CompanyForm({
  company,
  submitLabel,
  isPending,
  error,
  onSubmit,
}: CompanyFormProps) {
  const { t, i18n } = useTranslation();
  const initialTimeZone = company?.timeZone ?? browserTimeZone();
  const currencies = useMemo(() => listCurrencies(i18n.language), [i18n.language]);
  const timeZones = useMemo(() => listTimeZones(initialTimeZone), [initialTimeZone]);
  const { register, handleSubmit, formState } = useForm<
    CompanyProfileInput,
    unknown,
    CompanyProfile
  >({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: {
      name: company?.name ?? '',
      registrationNumber: company?.registrationNumber ?? '',
      email: company?.email ?? '',
      phone: company?.phone ?? '',
      address: company?.address ?? '',
      currency: company?.currency ?? '',
      timeZone: initialTimeZone,
    },
  });
  const { errors } = formState;

  return (
    <Form
      submitLabel={submitLabel}
      isPending={isPending}
      error={error}
      onSubmit={handleSubmit(onSubmit)}
    >
      <TextField
        label={t('company.name')}
        autoComplete="organization"
        error={errors.name}
        {...register('name')}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <SelectField
          label={t('company.currency')}
          error={errors.currency}
          {...register('currency')}
        >
          <option value="">{t('company.chooseCurrency')}</option>
          {currencies.map(({ code, label }) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('company.timeZone')}
          error={errors.timeZone}
          {...register('timeZone')}
        >
          {timeZones.map((timeZone) => (
            <option key={timeZone}>{timeZone}</option>
          ))}
        </SelectField>
        <TextField
          label={t('company.email')}
          type="email"
          isOptional
          error={errors.email}
          {...register('email')}
        />
        <TextField
          label={t('company.phone')}
          type="tel"
          autoComplete="tel"
          isOptional
          error={errors.phone}
          {...register('phone')}
        />
      </div>
      <TextField
        label={t('company.address')}
        autoComplete="street-address"
        isOptional
        error={errors.address}
        {...register('address')}
      />
      <TextField
        label={t('company.registrationNumber')}
        isOptional
        error={errors.registrationNumber}
        {...register('registrationNumber')}
      />
    </Form>
  );
}
