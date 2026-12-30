import { useSyncExternalStore } from 'react';
import { useMediaQuery } from './use-media-query';

let isPreparing = false;

function subscribe(onChange: () => void) {
  const start = () => {
    isPreparing = true;
    onChange();
  };
  const finish = () => {
    isPreparing = false;
    onChange();
  };
  window.addEventListener('beforeprint', start);
  window.addEventListener('afterprint', finish);
  return () => {
    window.removeEventListener('beforeprint', start);
    window.removeEventListener('afterprint', finish);
  };
}

/**
 * The browser counts the pages before it applies the print styles. Content that is different on
 * paper must therefore change at `beforeprint`, or blank pages follow it.
 */
export function useIsPrinting(): boolean {
  const isPrintStyle = useMediaQuery('print');
  return useSyncExternalStore(subscribe, () => isPreparing) || isPrintStyle;
}
