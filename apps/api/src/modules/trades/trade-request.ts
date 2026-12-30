import type { NewTrade } from '@e-stock/contracts';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { toDay } from './trade-view.js';

interface SavedTrade {
  id: string;
  locationId: string;
  contactId: string | null;
  date: Date;
  invoiceNumber: string | null;
  note: string | null;
  /** In the order they were entered. */
  items: { productId: string; quantity: Prisma.Decimal; unitPrice: Prisma.Decimal }[];
}

function isResultOf(saved: SavedTrade, trade: NewTrade): boolean {
  return (
    saved.locationId === trade.locationId &&
    saved.contactId === trade.contactId &&
    toDay(saved.date) === trade.date &&
    saved.invoiceNumber === trade.invoiceNumber &&
    saved.note === trade.note &&
    saved.items.length === trade.items.length &&
    saved.items.every(({ productId, quantity, unitPrice }, index) => {
      const item = trade.items[index];
      return (
        item?.productId === productId &&
        quantity.equals(item.quantity) &&
        unitPrice.equals(item.unitPrice)
      );
    })
  );
}

/**
 * Saves a purchase or sale once, however often the same request arrives. Returns its ID.
 * `findSaved` looks for what this person already saved with the same request key.
 */
export async function saveOnce(
  trade: NewTrade,
  findSaved: () => Promise<SavedTrade | null>,
  save: () => Promise<string>,
): Promise<string> {
  const find = async () => {
    const saved = await findSaved();
    if (saved && !isResultOf(saved, trade)) {
      throw new AppException(
        'REQUEST_KEY_REUSED',
        HttpStatus.CONFLICT,
        'This was already saved with other details.',
      );
    }
    return saved?.id;
  };
  const id = await find();
  if (id) {
    return id;
  }
  try {
    return await save();
  } catch (error) {
    // The same request may have been saved by another call while this one was waiting.
    const savedMeanwhile = await find();
    if (savedMeanwhile) {
      return savedMeanwhile;
    }
    throw error;
  }
}
