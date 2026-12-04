import prisma from '../lib/prismaClient.js';
import { NotFoundError } from '../lib/errors.js';
import { explainAnomaly } from './aiService.js';
import { detectAnomaly } from './anomalyService.js';
import { periodForDate } from './budgetMath.js';
import {
  FORECAST_WINDOW_MONTHS,
  forecastNextPeriod,
} from './forecastService.js';

/**
 * Category spend forecast report.
 *
 * Loads a contiguous monthly history for one category, then delegates the
 * prediction itself to the pure `forecastService`. Missing months are kept in
 * the series as zero so the chart's x-axis is evenly spaced and the SMA in
 * `forecastService` sees the same calendar window the user does.
 *
 * `groupBy` collapses the ledger to one row per day in Postgres; this module
 * only buckets those day totals into months. It never re-reads individual
 * transactions.
 */

/** Default number of historical months returned for the chart. */
export const DEFAULT_HISTORY_MONTHS = 6;

/** Upper bound so one request cannot scan an unbounded ledger. */
export const MAX_HISTORY_MONTHS = 24;

function parsePeriod(period) {
  const [year, month] = period.split('-').map(Number);
  return { year, month };
}

function formatPeriod(year, month) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/** The first instant of a "YYYY-MM" period, at UTC midnight. */
function periodStart(period) {
  const { year, month } = parsePeriod(period);
  return new Date(Date.UTC(year, month - 1, 1));
}

/** The period after `period`, rolling December into January. */
export function nextPeriod(period) {
  const { year, month } = parsePeriod(period);
  return formatPeriod(
    month === 12 ? year + 1 : year,
    month === 12 ? 1 : month + 1,
  );
}

/** `count` periods ending at `endPeriod`, oldest first. */
export function trailingPeriods(endPeriod, count) {
  const { year, month } = parsePeriod(endPeriod);
  const periods = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    periods.push(formatPeriod(date.getUTCFullYear(), date.getUTCMonth() + 1));
  }

  return periods;
}

/**
 * @param {string} userId
 * @param {object} options
 * @param {string} options.categoryId
 * @param {number} [options.months]  History length ending at `period`.
 * @param {string} [options.period]  End period, "YYYY-MM"; defaults to the
 *   current UTC month.
 * @returns {Promise<object>} `{ category, period, history, forecast, anomaly }`.
 * @throws {NotFoundError} if the category is not the user's or a system one.
 */
export async function getCategoryForecast(
  userId,
  { categoryId, months = DEFAULT_HISTORY_MONTHS, period },
) {
  const endPeriod = period ?? periodForDate(new Date());
  const historyMonths =
    Number.isInteger(months) && months > 0
      ? Math.min(months, MAX_HISTORY_MONTHS)
      : DEFAULT_HISTORY_MONTHS;
  const periods = trailingPeriods(endPeriod, historyMonths);

  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      OR: [{ userId }, { userId: null }],
    },
    select: { id: true, name: true },
  });

  if (!category) throw new NotFoundError('Category not found');

  const rows = await prisma.transaction.groupBy({
    by: ['date'],
    where: {
      userId,
      categoryId,
      type: 'expense',
      date: {
        gte: periodStart(periods[0]),
        lt: periodStart(nextPeriod(endPeriod)),
      },
    },
    _sum: { amount: true },
  });

  const totals = new Map(periods.map((entry) => [entry, 0]));
  for (const row of rows) {
    const rowPeriod = periodForDate(row.date);
    if (totals.has(rowPeriod)) {
      totals.set(rowPeriod, totals.get(rowPeriod) + (row._sum?.amount ?? 0));
    }
  }

  const history = periods.map((entry) => ({
    period: entry,
    amount: totals.get(entry),
  }));

  const currentSpend =
    history.length > 0 ? history[history.length - 1].amount : 0;
  const priorHistory = history.slice(0, -1);
  const historicalAverage =
    priorHistory.length === 0
      ? null
      : Math.round(
          priorHistory.reduce((sum, entry) => sum + entry.amount, 0) /
            priorHistory.length,
        );
  const detected =
    historicalAverage !== null &&
    detectAnomaly(currentSpend, historicalAverage);
  const explanation = detected
    ? await explainAnomaly(category.name, currentSpend, historicalAverage)
    : null;

  return {
    category,
    period: endPeriod,
    history,
    forecast: {
      period: nextPeriod(endPeriod),
      amount: forecastNextPeriod(history),
      method: 'moving_average',
      window: FORECAST_WINDOW_MONTHS,
    },
    // Additive and nullable. A missing baseline is not an anomaly, and an AI
    // failure leaves `explanation` null without failing the report.
    anomaly: {
      detected,
      currentSpend,
      historicalAverage,
      explanation,
    },
  };
}
