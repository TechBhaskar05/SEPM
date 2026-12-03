import { describe, expect, it } from 'vitest';

import {
  FORECAST_WINDOW_MONTHS,
  forecastNextPeriod,
} from '../../src/services/forecastService.js';

/**
 * Pure forecast maths. The expected values are calculated by hand so a change
 * to the averaging, windowing or rounding rule has to be deliberate.
 */
describe('forecastNextPeriod', () => {
  it('averages the trailing three months by default', () => {
    // (₹2,000 + ₹3,000 + ₹4,000) / 3 = ₹3,000
    expect(forecastNextPeriod([100000, 200000, 300000, 400000])).toBe(300000);
    expect(FORECAST_WINDOW_MONTHS).toBe(3);
  });

  it('forecasts a trending-up series from its trailing average', () => {
    // ₹1,000 -> ₹2,000 -> ₹3,000 -> ₹4,000 -> ₹5,000.
    // Trailing three: (₹3,000 + ₹4,000 + ₹5,000) / 3 = ₹4,000.
    expect(forecastNextPeriod([100000, 200000, 300000, 400000, 500000])).toBe(
      400000,
    );
  });

  it('forecasts a flat series as the same value', () => {
    // Every month spends ₹2,500; the average is ₹2,500.
    expect(forecastNextPeriod([250000, 250000, 250000, 250000, 250000])).toBe(
      250000,
    );
  });

  it('ignores older months outside the window', () => {
    // Only the final two of [100, 200, 300, 400, 500] count: (400+500)/2=450.
    expect(forecastNextPeriod([100, 200, 300, 400, 500], { window: 2 })).toBe(
      450,
    );
  });

  it('averages the available history when it is shorter than the window', () => {
    // (₹1,000 + ₹3,000) / 2 = ₹2,000, not divided by three.
    expect(forecastNextPeriod([100000, 300000])).toBe(200000);
  });

  it('rounds the average to the nearest paise', () => {
    // (100 + 200 + 400) / 3 = 233.33... -> 233
    expect(forecastNextPeriod([100, 200, 400])).toBe(233);
  });

  it('returns 0 when there is no history', () => {
    expect(forecastNextPeriod([])).toBe(0);
    expect(forecastNextPeriod(null)).toBe(0);
  });

  it('accepts history entries shaped as { period, amount }', () => {
    expect(
      forecastNextPeriod([
        { period: '2026-08', amount: 100000 },
        { period: '2026-09', amount: 200000 },
        { period: '2026-10', amount: 300000 },
      ]),
    ).toBe(200000);
  });

  it('treats a zero-spend month as real history rather than dropping it', () => {
    // (0 + 300000 + 0) / 3 = 100000
    expect(forecastNextPeriod([0, 300000, 0])).toBe(100000);
  });

  it('falls back to the default window for an invalid one', () => {
    expect(
      forecastNextPeriod([100000, 200000, 300000, 400000], { window: 0 }),
    ).toBe(300000);
    expect(
      forecastNextPeriod([100000, 200000, 300000, 400000], { window: 2.5 }),
    ).toBe(300000);
  });
});
