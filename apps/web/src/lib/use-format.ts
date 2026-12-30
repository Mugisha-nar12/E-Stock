import { useTranslation } from 'react-i18next';
import { useActiveCompany } from '@/features/session/use-session';

/** The most decimals that the database keeps for a price. */
const PRICE_DECIMALS = 4;
const QUANTITY_DECIMALS = 3;

/** Formats times, and exact amounts from the API without turning them into rounded JavaScript numbers. */
export function useFormat() {
  const { i18n } = useTranslation();
  const { currency, timeZone } = useActiveCompany();
  const price = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency,
    maximumFractionDigits: PRICE_DECIMALS,
  });
  const quantity = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: QUANTITY_DECIMALS,
  });
  const change = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: QUANTITY_DECIMALS,
    signDisplay: 'always',
  });
  const dateTime = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  });
  // A date from the API has no time zone, so no time zone may move it to another day.
  const day = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeZone: 'UTC' });
  const count = new Intl.NumberFormat(i18n.language);
  return {
    count: (value: number) => count.format(value),
    price: (value: string) => price.format(value as Intl.StringNumericLiteral),
    quantity: (value: string, unit: string) =>
      `${quantity.format(value as Intl.StringNumericLiteral)} ${unit}`,
    /** Shows a plus or minus sign. */
    change: (value: string, unit: string) =>
      `${change.format(value as Intl.StringNumericLiteral)} ${unit}`,
    /** Shows a time from the API in the time zone of the company. */
    dateTime: (value: string) => dateTime.format(new Date(value)),
    /** Shows a date without a time, such as 2026-12-30. */
    day: (value: string) => day.format(new Date(value)),
  };
}
