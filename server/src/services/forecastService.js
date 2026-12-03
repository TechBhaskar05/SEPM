/**
 * Next-period spend forecasting.
 *
 * Method: simple moving average (SMA) over the trailing
 * `FORECAST_WINDOW_MONTHS` months.
 *
 * Chosen over linear regression deliberately. Category spend is reported as a
 * short monthly series (often 3-12 points), is noisy, and is frequently zero
 * in months with no purchases. A least-squares line through that data can
 * overfit a single spike, and extrapolating it can produce a negative or
 * wildly large "forecast" for a non-negative quantity. SMA makes no trend
 * assumption, is stable in the presence of one outlier, needs no minimum
 * number of points, and is trivial to explain to a user. The trade-off is
 * that it lags a real trend, which is acceptable for a next-month estimate.
 *
 * This module is pure: no database, no clock, no Prisma import. `reportService`
 * loads the history and calls `forecastNextPeriod`; keeping the maths here means
 * it can be unit tested directly against a hand-calculated series.
 *
 * Money stays integer paise end to end. The average is rounded to the nearest
 * paise only on return.
 */

/** How many recent months the moving average uses. */
export const FORECAST_WINDOW_MONTHS = 3;

/**
 * @param {Array<number|{amount:number}>} categoryHistory  Monthly spend,
 *   oldest first. Each entry is either an integer paise amount or an object
 *   with an `amount` field.
 * @param {object} [options]
 * @param {number} [options.window]  Trailing months to average. Defaults to
 *   `FORECAST_WINDOW_MONTHS`; must be a positive integer.
 * @returns {number} Forecast for the next period in integer paise, or 0 when
 *   there is no usable history.
 */
export function forecastNextPeriod(
  categoryHistory,
  { window = FORECAST_WINDOW_MONTHS } = {},
) {
  const entries = Array.isArray(categoryHistory) ? categoryHistory : [];
  const amounts = entries
    .map((entry) =>
      typeof entry === 'number' ? entry : (entry?.amount ?? Number.NaN),
    )
    .filter((amount) => Number.isFinite(amount));

  if (amounts.length === 0) return 0;

  const size =
    Number.isInteger(window) && window > 0 ? window : FORECAST_WINDOW_MONTHS;

  // With a shorter history than the window, average what exists rather than
  // padding missing months with zero - a brand-new user should not be told
  // their next month is one third of their only month's spend.
  const trailing = amounts.slice(-size);
  const total = trailing.reduce((sum, amount) => sum + amount, 0);

  return Math.round(total / trailing.length);
}
