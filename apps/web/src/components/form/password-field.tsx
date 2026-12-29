import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { controlClassName, Field, type FieldProps } from './field';

type PasswordFieldProps = FieldProps &
  Omit<ComponentProps<'input'>, 'id' | 'className' | 'type' | 'autoComplete'> & {
    autoComplete: 'current-password' | 'new-password';
  };

export function PasswordField({ label, hint, error, ...inputProps }: PasswordFieldProps) {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <Field label={label} error={error} {...(hint && { hint })}>
      {(control) => (
        <div className="relative">
          <input
            {...inputProps}
            {...control}
            type={isVisible ? 'text' : 'password'}
            className={cn(controlClassName, 'pr-12')}
          />
          <Button
            variant="ghost"
            size="icon"
            className="absolute inset-y-0 right-0"
            aria-label={t(isVisible ? 'fields.hidePassword' : 'fields.showPassword')}
            onClick={() => {
              setIsVisible(!isVisible);
            }}
          >
            <Icon aria-hidden="true" className="size-5" />
          </Button>
        </div>
      )}
    </Field>
  );
}
