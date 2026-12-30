/** How people name a transfer, such as TR-12. */
export function transferReference(number: number): string {
  return `TR-${String(number)}`;
}
