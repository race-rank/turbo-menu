/**
 * The line above "Welcome to Turbo" while the New Year's Eve theme is on.
 * Pure, so it is tested with fixed instants. Turbo is in Bucharest, so the
 * countdown runs to midnight there, whatever the phone's own time zone.
 */
export interface NewYearBanner {
  /** countdown on 31 December, celebrate in January, greeting any other day. */
  kind: 'countdown' | 'celebrate' | 'greeting';
  text: string;
  /** The year being counted down to or celebrated. */
  year: number;
}

const TIME_ZONE = 'Europe/Bucharest';

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric',
  hourCycle: 'h23',
});

const wallClock = (ms: number) => {
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(new Date(ms))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return parts as { year: number; month: number; day: number; hour: number; minute: number; second: number };
};

/** The instant it is 00:00 on 1 January `year` in Bucharest. */
const midnightInBucharest = (year: number): number => {
  const asUtc = Date.UTC(year, 0, 1);
  const p = wallClock(asUtc);
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - asUtc;
  return asUtc - offset;
};

const remainingText = (ms: number, year: number): string => {
  if (ms < 60_000) return `${Math.ceil(ms / 1000)} s to ${year}`;
  const minutes = Math.ceil(ms / 60_000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min to ${year}`;
  return m === 0 ? `${h} h to ${year}` : `${h} h ${m} min to ${year}`;
};

export const newYearBanner = (nowMs: number): NewYearBanner => {
  const now = wallClock(nowMs);
  if (now.month === 1) return { kind: 'celebrate', text: `Happy ${now.year}!`, year: now.year };
  const year = now.year + 1;
  if (now.month === 12 && now.day === 31) {
    return { kind: 'countdown', text: remainingText(midnightInBucharest(year) - nowMs, year), year };
  }
  return { kind: 'greeting', text: 'Happy New Year', year };
};
