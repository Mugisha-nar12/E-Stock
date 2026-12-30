/** How people name a transfer, such as TR-12. */
export function transferReference(number: number): string {
  return `TR-${String(number)}`;
}

/** How people name a purchase, such as PU-12. */
export function purchaseReference(number: number): string {
  return `PU-${String(number)}`;
}

/** How people name a sale, such as SA-12. */
export function saleReference(number: number): string {
  return `SA-${String(number)}`;
}
