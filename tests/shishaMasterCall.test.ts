import { describe, expect, it } from 'vitest';
import { CALL_TTL_MS, calledAgo, isCallExpired, shishaTableLabel } from '../src/services/waiterCalls';

const at = (min: number) => new Date(Date.UTC(2026, 11, 22, 20, 0) + min * 60_000);

describe('isCallExpired', () => {
  it('lasts 20 minutes', () => { expect(CALL_TTL_MS).toBe(20 * 60_000); });
  it('is fresh up to 20 minutes and expired after', () => {
    expect(isCallExpired(at(0), at(0).getTime())).toBe(false);
    expect(isCallExpired(at(0), at(19.9).getTime())).toBe(false);
    expect(isCallExpired(at(0), at(20).getTime())).toBe(false);
    expect(isCallExpired(at(0), at(20).getTime() + 1)).toBe(true);
    expect(isCallExpired(at(0), at(90).getTime())).toBe(true);
  });
  it('treats a timestamp slightly in the future (clock skew) as fresh', () => {
    expect(isCallExpired(at(1), at(0).getTime())).toBe(false);
  });
});

describe('calledAgo', () => {
  it('says just now under a minute, then whole minutes', () => {
    expect(calledAgo(at(0), at(0).getTime())).toBe('Called just now');
    expect(calledAgo(at(0), at(0.9).getTime())).toBe('Called just now');
    expect(calledAgo(at(0), at(1).getTime())).toBe('Called 1 min ago');
    expect(calledAgo(at(0), at(2.5).getTime())).toBe('Called 2 min ago');
    expect(calledAgo(at(1), at(0).getTime())).toBe('Called just now');
  });
});

describe('shishaTableLabel', () => {
  it('names a table or the bar', () => {
    expect(shishaTableLabel('table-5')).toBe('table 5');
    expect(shishaTableLabel('table-12')).toBe('table 12');
    expect(shishaTableLabel('bar')).toBe('the bar');
  });
});
