import { useTranslation } from 'react-i18next';
import { useActiveCompany } from '@/features/session/use-session';

/** The most decimals that the database keeps for a price. */
const PRICE_DECIMALS = 4;
const QUANTITY_DECIMALS = 3;

/** Formats exact amounts from the API without turning them into rounded JavaScript numbers. */
export function useFormat() {
  const { i18n } = useTranslation();
  const { currency } = useActiveCompany();
  const price = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency,
    maximumFractionDigits: PRICE_DECIMALS,
  });
  const quantity = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: QUANTITY_DECIMALS,
  });
  return {
    price: (value: string) => price.format(value as Intl.StringNumericLiteral),
    quantity: (value: string, unit: string) =>
      `${quantity.format(value as Intl.StringNumericLiteral)} ${unit}`,
  };
}
