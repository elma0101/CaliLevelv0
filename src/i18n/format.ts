const MONTH = 31 * 86_400_000;

/** "Fri, Jan 1", and with the year when it is long ago. A date (YYYY-MM-DD) has no time zone: none moves it. */
export function formatDay(isoDate: string, language: string, now = new Date()): string {
  return format(isoDate, language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(Math.abs(now.getTime() - Date.parse(isoDate)) > 10 * MONTH && { year: 'numeric' }),
  });
}

/** "Jan 1", where there is little room. */
export const formatShortDay = (isoDate: string, language: string): string => format(isoDate, language, { day: 'numeric', month: 'short' });

const format = (isoDate: string, language: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`));

/** "1,250", "102.5" */
export const formatNumber = (value: number, language: string): string => new Intl.NumberFormat(language).format(value);
