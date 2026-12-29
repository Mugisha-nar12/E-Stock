import {
  businessDescriptionSchema,
  type BusinessDescription,
  type SetupOptions,
  type SetupSuggestion,
} from '@e-stock/contracts';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Form } from '@/components/form/form';
import { TextAreaField } from '@/components/form/text-area-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useSuggestSetup } from './setup-queries';

interface BusinessStepProps {
  options: SetupOptions;
  onSuggested: (suggestion: SetupSuggestion) => void;
}

/** Finds out what kind of business this is, from a list or from the Owner's own words. */
export function BusinessStep({ options, onSuggested }: BusinessStepProps) {
  const { t } = useTranslation();
  const { likelyBusinessType, startingPoints, usesAi } = options;
  const isLikely = ({ businessType }: { businessType: string }) =>
    businessType === likelyBusinessType;
  const likelyFirst = [
    ...startingPoints.filter(isLikely),
    ...startingPoints.filter((startingPoint) => !isLikely(startingPoint)),
  ];

  return (
    <>
      <Card className="space-y-4">
        <h2 className="font-semibold">{t('setup.describeTitle')}</h2>
        <DescribeForm usesAi={usesAi} onSuggested={onSuggested} />
      </Card>
      <Card className="space-y-4">
        <h2 className="font-semibold">{t('setup.chooseType')}</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {likelyFirst.map((startingPoint) => (
            <li key={startingPoint.businessType}>
              <Button
                variant="secondary"
                className="h-full w-full flex-wrap justify-between py-2 text-left whitespace-normal"
                onClick={() => {
                  onSuggested({ ...startingPoint, source: 'BUILT_IN' });
                }}
              >
                {t(`setup.types.${startingPoint.businessType}`)}
                {isLikely(startingPoint) && <Badge tone="success">{t('setup.likely')}</Badge>}
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

interface DescribeFormProps {
  usesAi: boolean;
  onSuggested: (suggestion: SetupSuggestion) => void;
}

function DescribeForm({ usesAi, onSuggested }: DescribeFormProps) {
  const { t } = useTranslation();
  const suggest = useSuggestSetup();
  const { register, handleSubmit, formState } = useForm<BusinessDescription>({
    resolver: zodResolver(businessDescriptionSchema),
    defaultValues: { description: '' },
  });

  return (
    <Form
      submitLabel={t('setup.suggest')}
      isPending={suggest.isPending}
      error={suggest.error}
      onSubmit={handleSubmit((values) => {
        suggest.mutate(values, { onSuccess: onSuggested });
      })}
    >
      <TextAreaField
        label={t('setup.describe')}
        hint={t(usesAi ? 'setup.describeHintAi' : 'setup.describeHint')}
        error={formState.errors.description}
        {...register('description')}
      />
      <p role="status" className="text-ink-muted empty:hidden">
        {suggest.isPending && t('setup.suggesting')}
      </p>
    </Form>
  );
}
