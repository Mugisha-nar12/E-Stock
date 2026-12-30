import {
  addAmounts,
  isStorableAmount,
  lineTotal,
  validationMessages,
  type NewTrade,
} from '@e-stock/contracts';
import { ValidationFailedException } from '../../common/validation.js';
import { Prisma } from '../../generated/prisma/client.js';
import { refuseItems, type ItemQuantity } from '../stock/item-checks.js';

export interface TradeLine extends ItemQuantity {
  position: number;
  unitPrice: Prisma.Decimal;
  lineTotal: string;
}

/** Works out the amounts of a purchase or sale. The browser only shows them, and never sends them. */
export function priceItems(items: NewTrade['items']): { lines: TradeLine[]; total: string } {
  const lines = items.map(({ productId, quantity, unitPrice }, position) => ({
    productId,
    position,
    quantity: new Prisma.Decimal(quantity),
    unitPrice: new Prisma.Decimal(unitPrice),
    lineTotal: lineTotal(quantity, unitPrice),
  }));
  refuseItems(
    lines,
    validationMessages.amountTooLarge,
    (line) => !isStorableAmount(line.lineTotal),
  );
  const total = addAmounts(lines.map((line) => line.lineTotal));
  if (!isStorableAmount(total)) {
    throw new ValidationFailedException([
      { path: 'items', message: validationMessages.amountTooLarge },
    ]);
  }
  return { lines, total };
}
