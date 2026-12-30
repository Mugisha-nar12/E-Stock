import { businessDay } from '@e-stock/contracts';

export interface Period {
  from: string;
  to: string;
}

export const periodNames = ['today', 'thisMonth', 'lastMonth', 'thisYear'] as const;
export type PeriodName = (typeof periodNames)[number];

function lastDayOfMonthBefore(day: string): string {
  const [year = 0, month = 1] = day.split('-').map(Number);
  // Day 0 of a month is the last day of the month before it.
  return new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10);
}

function startOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Works out the days on the clock of the company. */
export function namedPeriod(name: PeriodName, timeZone: string, now = new Date()): Period {
  const today = businessDay(timeZone, now);
  switch (name) {
    case 'today':
      return { from: today, to: today };
    case 'thisMonth':
      return { from: startOfMonth(today), to: today };
    case 'lastMonth': {
      const to = lastDayOfMonthBefore(today);
      return { from: startOfMonth(to), to };
    }
    case 'thisYear':
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}
