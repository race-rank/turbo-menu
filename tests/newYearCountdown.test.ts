import { describe, expect, it } from 'vitest';
import { newYearBanner } from '../src/services/newYearCountdown';

// Bucharest is UTC+2 in winter, so midnight on 1 January is 22:00 UTC on 31 December.
const utc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s);

describe('newYearBanner', () => {
  it('counts down in hours and minutes on 31 December, Bucharest time', () => {
    expect(newYearBanner(utc(2026, 12, 31, 18, 48))).toEqual({ kind: 'countdown', text: '3 h 12 min to 2027', year: 2027 });
    // 00:30 in Bucharest on the 31st is still 30 Dec 22:30 UTC.
    expect(newYearBanner(utc(2026, 12, 30, 22, 30)).text).toBe('23 h 30 min to 2027');
  });

  it('rounds up so it never says 0 min while time is left', () => {
    expect(newYearBanner(utc(2026, 12, 31, 21, 1, 1)).text).toBe('59 min to 2027');
    expect(newYearBanner(utc(2026, 12, 31, 21, 0, 1)).text).toBe('1 h to 2027');
    expect(newYearBanner(utc(2026, 12, 31, 20, 0, 0)).text).toBe('2 h to 2027');
  });

  it('counts the last minute in seconds', () => {
    expect(newYearBanner(utc(2026, 12, 31, 21, 59, 18))).toEqual({ kind: 'countdown', text: '42 s to 2027', year: 2027 });
  });

  it('celebrates from midnight, Bucharest time, through January', () => {
    expect(newYearBanner(utc(2026, 12, 31, 22, 0, 0))).toEqual({ kind: 'celebrate', text: 'Happy 2027!', year: 2027 });
    expect(newYearBanner(utc(2027, 1, 15, 12)).text).toBe('Happy 2027!');
  });

  it('says Happy New Year on other days', () => {
    expect(newYearBanner(utc(2026, 12, 29, 12))).toEqual({ kind: 'greeting', text: 'Happy New Year', year: 2027 });
    // 30 Dec 21:59 UTC is still 30 Dec 23:59 in Bucharest.
    expect(newYearBanner(utc(2026, 12, 30, 21, 59)).kind).toBe('greeting');
  });
});
