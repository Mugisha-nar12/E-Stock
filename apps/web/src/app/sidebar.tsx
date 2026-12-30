import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { Brand } from './brand';
import { MainNavigation } from './main-navigation';

/** Always full on laptops. On tablets it shows icons only, until the user opens it. */
export function Sidebar() {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const labelClassName = isExpanded ? '' : 'md:max-lg:sr-only';
  const ToggleIcon = isExpanded ? PanelLeftClose : PanelLeftOpen;

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-3 md:flex lg:w-64 print:hidden',
        isExpanded ? 'md:w-56' : 'md:w-18',
      )}
    >
      <div className="px-2 py-2">
        <Brand labelClassName={labelClassName} />
      </div>
      <MainNavigation labelClassName={labelClassName} />
      <Button
        variant="ghost"
        size="icon"
        className="mt-auto lg:hidden"
        aria-expanded={isExpanded}
        aria-label={t(isExpanded ? 'navigation.collapse' : 'navigation.expand')}
        onClick={() => {
          setIsExpanded(!isExpanded);
        }}
      >
        <ToggleIcon aria-hidden="true" className="size-5" />
      </Button>
    </aside>
  );
}
