import { Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { TextField } from './text-field';

interface SearchFieldProps {
  label: string;
  /** The search that is applied now. */
  value: string;
  onSearch: (search: string) => void;
}

/** Searches when the user presses Enter or the button. */
export function SearchField({ label, value, onSearch }: SearchFieldProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  // Follows the address when the filters are cleared or Back is used.
  if (value !== shownValue) {
    setShownValue(value);
    setText(value);
  }

  return (
    <form
      role="search"
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        // A search in a dialog must not submit the form that opened the dialog.
        event.stopPropagation();
        onSearch(text.trim());
      }}
    >
      <div className="grow">
        <TextField
          type="search"
          label={label}
          maxLength={100}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </div>
      <Button type="submit" variant="secondary" size="icon" aria-label={t('common.search')}>
        <Search aria-hidden="true" className="size-5" />
      </Button>
    </form>
  );
}
