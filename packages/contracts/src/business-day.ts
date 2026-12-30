/** The date in a time zone, such as 2026-12-30. A business day follows the clock of the company. */
export function businessDay(timeZone: string, time = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(time);
  const find = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return [find('year'), find('month'), find('day')].join('-');
}
