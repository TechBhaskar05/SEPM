import { api, toApiError } from './httpClient.js';

/**
 * Client wrapper for `GET /api/reports`.
 *
 * One payload carries every report type for the selected `period`, plus the
 * previous period when `compare` is true. Amounts are integer paise; savings
 * rates are already rounded percentages, and a period with no income has a
 * `null` rate rather than an unrepresentable division.
 */
export async function getReports({ period, compare } = {}) {
  try {
    const { data } = await api.get('/reports', {
      params: {
        period,
        compare,
      },
    });
    return data;
  } catch (error) {
    throw toApiError(error);
  }
}

/**
 * Client wrapper for `GET /api/reports/forecast`.
 *
 * The response is `{ category, period, history, forecast, anomaly }`, where
 * `history` is a contiguous monthly series ending at `period`, `forecast` is
 * the next period's projected spend, and `anomaly.explanation` is nullable
 * AI text for a deterministically flagged spike. Amounts are integer paise.
 */

export async function getCategoryForecast({ categoryId, months, period } = {}) {
  try {
    const { data } = await api.get('/reports/forecast', {
      params: {
        categoryId,
        ...(months ? { months } : {}),
        ...(period ? { period } : {}),
      },
    });
    return data;
  } catch (error) {
    throw toApiError(error);
  }
}
