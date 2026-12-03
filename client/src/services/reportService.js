import { api, toApiError } from './httpClient.js';

/**
 * Client wrapper for `GET /api/reports/forecast`.
 *
 * The response is `{ category, period, history, forecast }`, where `history`
 * is a contiguous monthly series ending at `period` and `forecast` is the
 * next period's projected spend. Amounts are integer paise.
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
