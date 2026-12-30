/** Exact sums for purchases and sales. JavaScript numbers would round large or long amounts. */

const QUANTITY_DECIMALS = 3;
const PRICE_DECIMALS = 4;
const AMOUNT_DECIMALS = 2;

/** What the database columns for amounts can hold: 16 digits before the point. */
const AMOUNT_LIMIT = 10n ** BigInt(16 + AMOUNT_DECIMALS);

/** Turns text such as `2.5` into a whole number of the smallest step: 2500 with three decimals. */
function toSteps(value: string, decimals: number): bigint {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(decimals, '0'));
}

function toText(steps: bigint): string {
  const digits = steps.toString().padStart(AMOUNT_DECIMALS + 1, '0');
  return `${digits.slice(0, -AMOUNT_DECIMALS)}.${digits.slice(-AMOUNT_DECIMALS)}`;
}

/** Quantity times price, rounded to two decimals with a half going up. Both must be valid input. */
export function lineTotal(quantity: string, price: string): string {
  const exact = toSteps(quantity, QUANTITY_DECIMALS) * toSteps(price, PRICE_DECIMALS);
  const divisor = 10n ** BigInt(QUANTITY_DECIMALS + PRICE_DECIMALS - AMOUNT_DECIMALS);
  return toText((exact + divisor / 2n) / divisor);
}

export function addAmounts(amounts: string[]): string {
  return toText(amounts.reduce((sum, amount) => sum + toSteps(amount, AMOUNT_DECIMALS), 0n));
}

/** Whether an amount fits in the database. */
export function isStorableAmount(amount: string): boolean {
  return toSteps(amount, AMOUNT_DECIMALS) < AMOUNT_LIMIT;
}
