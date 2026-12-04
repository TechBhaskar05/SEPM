import { describe, expect, it } from 'vitest';

import {
  forecastQuerySchema,
  reportQuerySchema,
} from '../../src/validators/reportValidator.js';

const CATEGORY_ID = '33333333-3333-4333-8333-333333333333';

describe('reportQuerySchema', () => {
  it('parses the comparison query string, including "false"', () => {
    expect(reportQuerySchema.parse({ compare: 'true' }).compare).toBe(true);
    expect(reportQuerySchema.parse({ compare: 'false' }).compare).toBe(false);
  });

  it('leaves absent options undefined so the service defaults apply', () => {
    expect(reportQuerySchema.parse({})).toEqual({});
  });

  it('rejects a malformed period', () => {
    expect(() => reportQuerySchema.parse({ period: 'October 2026' })).toThrow(
      /YYYY-MM/,
    );
  });
});

describe('forecastQuerySchema', () => {
  it('accepts an optional period alongside the category', () => {
    expect(
      forecastQuerySchema.parse({
        categoryId: CATEGORY_ID,
        period: '2026-10',
      }),
    ).toMatchObject({ categoryId: CATEGORY_ID, period: '2026-10' });
  });

  it('still rejects a malformed period', () => {
    expect(() =>
      forecastQuerySchema.parse({
        categoryId: CATEGORY_ID,
        period: '2026-13',
      }),
    ).toThrow(/YYYY-MM/);
  });
});
