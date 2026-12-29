import type { SetupChoices, SetupResult, SetupSuggestion } from '@e-stock/contracts';
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useApplySetup } from './setup-queries';

interface ReviewStepProps {
  suggestion: SetupSuggestion;
  onBack: () => void;
  onApplied: (result: SetupResult) => void;
}

interface ReviewValues {
  categoryNames: string[];
  locationCodes: string[];
}

/** Everything starts ticked. The Owner unticks what the business does not need. */
export function ReviewStep({ suggestion, onBack, onApplied }: ReviewStepProps) {
  const { t } = useTranslation();
  const { businessType, categories, locations, source } = suggestion;
  const apply = useApplySetup();
  const { register, handleSubmit, control } = useForm<ReviewValues>({
    defaultValues: {
      categoryNames: categories.map(({ name }) => name),
      locationCodes: locations.map(({ code }) => code),
    },
  });
  const chosen = useWatch({ control });
  const count = (chosen.categoryNames?.length ?? 0) + (chosen.locationCodes?.length ?? 0);

  const toChoices = ({ categoryNames, locationCodes }: ReviewValues): SetupChoices => ({
    categories: categories.filter(({ name }) => categoryNames.includes(name)),
    locations: locations.filter(({ code }) => locationCodes.includes(code)),
  });

  return (
    <>
      <PageHeader
        title={t('setup.reviewTitle')}
        description={t(source === 'AI' ? 'setup.reviewAi' : 'setup.reviewBuiltIn', {
          type: t(`setup.types.${businessType}`),
        })}
        action={
          <Button variant="secondary" onClick={onBack}>
            {t('setup.back')}
          </Button>
        }
      />
      <Card>
        <Form
          submitLabel={t('setup.apply', { count })}
          isPending={apply.isPending || count === 0}
          error={apply.error}
          onSubmit={handleSubmit((values) => {
            apply.mutate(toChoices(values), { onSuccess: onApplied });
          })}
        >
          <fieldset>
            <legend className="mb-1 font-semibold">{t('categories.title')}</legend>
            <div className="grid gap-x-6 md:grid-cols-2">
              {categories.map(({ name, description }) => (
                <Choice
                  key={name}
                  value={name}
                  label={name}
                  detail={description}
                  field={register('categoryNames')}
                />
              ))}
            </div>
          </fieldset>
          {locations.length > 0 && (
            <fieldset>
              <legend className="mb-1 font-semibold">{t('locations.title')}</legend>
              <div className="grid gap-x-6 md:grid-cols-2">
                {locations.map(({ name, code, type }) => (
                  <Choice
                    key={code}
                    value={code}
                    label={name}
                    detail={`${t(`locations.types.${type}`)}, ${code}`}
                    field={register('locationCodes')}
                  />
                ))}
              </div>
            </fieldset>
          )}
          <p className="text-sm text-ink-muted">{t('setup.changeLater')}</p>
        </Form>
      </Card>
    </>
  );
}

interface ChoiceProps {
  value: string;
  label: string;
  detail: string | null;
  field: UseFormRegisterReturn;
}

function Choice({ value, label, detail, field }: ChoiceProps) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-2">
      <input
        type="checkbox"
        value={value}
        className="mt-0.5 size-5 shrink-0 accent-primary"
        {...field}
      />
      <span className="min-w-0 wrap-anywhere">
        {label}
        {detail && <span className="block text-sm text-ink-muted">{detail}</span>}
      </span>
    </label>
  );
}
