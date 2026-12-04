import { api, toApiError } from './httpClient.js';

/**
 * Client wrapper for `GET /api/reports/forecast`.
 *
 * The response is `{ category, period, history, forecast, anomaly }`, where
 * `history` is a contiguous monthly series ending at `period`, `forecast` is
 * the next period's projected spend, and `anomaly.explanation` is nullable
 * AI text for a deterministically flagged spike. Amounts are integer paise.
 */

export async function getCategoryForecast({ categoryId, months } = {}) {
  try {
    const { data } = await api.get('/reports/forecast', {
      params: {
        categoryId,
        ...(months ? { months } : {}),
      },
    });
    return data;
  } catch (error) {
    throw toApiError(error);
  }
}
