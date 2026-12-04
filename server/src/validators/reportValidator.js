import { z } from 'zod';

import { uuid, yearMonth } from './commonValidator.js';

/**
 * Query schema for `GET /api/reports`.
 *
 * `compare` arrives as a query-string, so it is parsed from the only two
 * spellings the client sends rather than `z.coerce.boolean()`, which treats the
 * non-empty string "false" as true.
 */
export const reportQuerySchema = z.object({
  period: yearMonth.optional(),
  compare: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

/**
 * Query schema for `GET /api/reports/forecast`.
 *
 * `months` is the history window shown on the chart and is capped at 24 so a
 * single request cannot scan an unbounded ledger. The forecast's own average
 * window is a service constant (`FORECAST_WINDOW_MONTHS`), not a request knob.
 */
export const forecastQuerySchema = z.object({
  categoryId: uuid,
  period: yearMonth.optional(),
  months: z.coerce
    .number()
    .int('Months must be a whole number')
    .min(1, 'Months must be at least 1')
    .max(24, 'Months cannot exceed 24')
    .optional(),
});
