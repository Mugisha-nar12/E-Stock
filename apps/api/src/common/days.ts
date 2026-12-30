/** The moment a day such as 2026-12-30 starts on the clocks of a time zone. */
export function startOfDay(day: string, timeZone: string): Date {
  const { epochMilliseconds } = Temporal.PlainDate.from(day).toZonedDateTime(timeZone);
  return new Date(epochMilliseconds);
}

/** The moment it ends, which is when the next day starts. */
export function endOfDay(day: string, timeZone: string): Date {
  return startOfDay(Temporal.PlainDate.from(day).add({ days: 1 }).toString(), timeZone);
}
