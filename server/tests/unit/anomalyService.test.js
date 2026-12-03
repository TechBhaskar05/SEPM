import { describe, expect, it } from 'vitest';

import {
  DEFAULT_ANOMALY_THRESHOLD,
  detectAnomaly,
} from '../../src/services/anomalyService.js';

/**
 * Pure anomaly threshold. Money is integer paise; the comparison is strict, so
 * exactly 2x (or the supplied multiple) is not flagged.
 */
describe('detectAnomaly', () => {
  it('uses a default threshold of 2x', () => {
    expect(DEFAULT_ANOMALY_THRESHOLD).toBe(2);
  });

  it('does not flag spend just under the threshold boundary', () => {
    // ₹199.99 vs ₹100 average, default 2x boundary at ₹200.
    expect(detectAnomaly(19999, 10000)).toBe(false);
  });

  it('does not flag spend exactly at the threshold boundary', () => {
    // ₹200 is exactly 2x ₹100, and the comparison is strict.
    expect(detectAnomaly(20000, 10000)).toBe(false);
  });

  it('flags spend just over the threshold boundary', () => {
    // ₹200.01 vs ₹100 average.
    expect(detectAnomaly(20001, 10000)).toBe(true);
  });

  it('uses a caller-supplied threshold', () => {
    // 2.5x is above 2x but not above 3x.
    expect(detectAnomaly(25000, 10000, 3)).toBe(false);
    expect(detectAnomaly(30001, 10000, 3)).toBe(true);
  });

  it('handles a zero historical average without dividing by zero or throwing', () => {
    // The implementation compares against avg * threshold; avg = 0 is safe.
    expect(() => detectAnomaly(0, 0)).not.toThrow();
    expect(detectAnomaly(0, 0)).toBe(false);
    expect(detectAnomaly(1, 0)).toBe(true);
    expect(detectAnomaly(100000, 0)).toBe(true);
    expect(detectAnomaly(0, 0, 3)).toBe(false);
    expect(detectAnomaly(1, 0, 3)).toBe(true);
  });
});
