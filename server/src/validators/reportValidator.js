import { z } from 'zod';

import { uuid } from './commonValidator.js';

/**
 * Query schema for `GET /api/reports/forecast`.
 *
 * `months` is the history window shown on the chart and is capped at 24 so a
 * single request cannot scan an unbounded ledger. The forecast's own average
 * window is a service constant (`FORECAST_WINDOW_MONTHS`), not a request knob.
 */
export const forecastQuerySchema = z.object({
  categoryId: uuid,
  months: z.coerce
    .number()
    .int('Months must be a whole number')
    .min(1, 'Months must be at least 1')
    .max(24, 'Months cannot exceed 24')
    .optional(),
});
