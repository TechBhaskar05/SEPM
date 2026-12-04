/**
 * Pure report builders.
 *
 * The service below this module owns the Prisma queries. Everything here takes
 * already-aggregated rows and returns the shape the Reports page renders, so
 * the arithmetic can be tested without a database mock and the client fixtures
 * can be built from the same functions the API ships.
 *
 * Money is integer paise throughout. The only division is for display
 * percentages and savings rate, and every result is rounded once, at the end.
 */

import {
  periodForDate,
  toBudgetView,
  evaluateThresholds,
} from './budgetMath.js';
import { sumType } from './dashboardMath.js';

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function round2(value) {
  return Math.round(value * 100) / 100;
}

function periodLabel(year, month) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

/** The period immediately before `period`, rolling January into December. */
export function previousPeriod(period) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 2, 1));

  return periodLabel(date.getUTCFullYear(), date.getUTCMonth() + 1);
}

/** The UTC bounds of the calendar year containing `period`. */
export function yearRange(period) {
  const year = Number(period.slice(0, 4));

  return {
    year,
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

function amountOf(row) {
  return row?._sum?.amount ?? 0;
}

function categoryName(categoryId, nameById) {
  if (!categoryId) return 'Uncategorised';
  return nameById.get(categoryId) ?? 'Unknown category';
}

/**
 * Monthly income and expense totals from a Prisma `groupBy` on `type`.
 *
 * Transfers are ignored by `sumType`, so they never inflate either side of the
 * report.
 */
export function buildMonthlyIncomeExpense(rows, period) {
  const income = sumType(rows, 'income');
  const expenses = sumType(rows, 'expense');

  return {
    period,
    income,
    expenses,
    net: income - expenses,
  };
}

/**
 * Income versus expenditure, with the previous period alongside it when the
 * caller asked to compare. `change` is signed in paise, not a percentage: the
 * UI can display it without guessing which direction is good for a given
 * figure.
 */
export function buildIncomeVsExpenditure(current, previous = null) {
  return {
    period: current.period,
    current,
    previous,
    change: previous
      ? {
          income: current.income - previous.income,
          expenses: current.expenses - previous.expenses,
          net: current.net - previous.net,
        }
      : null,
  };
}

/**
 * Category-wise spending, including previous-period amounts and a signed
 * percentage change.
 *
 * Categories present only in the previous period are kept with a current amount
 * of zero so a comparison shows the disappearance of a category rather than
 * silently dropping it.
 */
export function buildCategorySpending({
  period,
  rows = [],
  categories = [],
  totalExpenses = 0,
  previousPeriod: comparisonPeriod = null,
  previousRows = null,
  previousTotalExpenses = 0,
}) {
  const nameById = new Map(
    categories.map((category) => [category.id, category.name]),
  );

  const currentById = new Map();
  for (const row of rows) {
    currentById.set(row.categoryId ?? null, amountOf(row));
  }

  const previousById = new Map();
  if (previousRows) {
    for (const row of previousRows) {
      previousById.set(row.categoryId ?? null, amountOf(row));
    }
  }

  const ids = new Set([...currentById.keys(), ...previousById.keys()]);
  const entries = [...ids].map((categoryId) => {
    const amount = currentById.get(categoryId) ?? 0;
    const previousAmount = previousById.get(categoryId) ?? 0;
    const changePercent =
      previousRows && previousAmount > 0
        ? round2(((amount - previousAmount) / previousAmount) * 100)
        : null;

    return {
      categoryId,
      categoryName: categoryName(categoryId, nameById),
      amount,
      percentage:
        totalExpenses > 0 ? round2((amount / totalExpenses) * 100) : 0,
      ...(previousRows
        ? {
            previousAmount,
            changePercent,
          }
        : {}),
    };
  });

  entries.sort((left, right) => {
    if (right.amount !== left.amount) return right.amount - left.amount;
    if (right.previousAmount !== left.previousAmount) {
      return (right.previousAmount ?? 0) - (left.previousAmount ?? 0);
    }
    return left.categoryName.localeCompare(right.categoryName);
  });

  return {
    period,
    previousPeriod: previousRows ? comparisonPeriod : null,
    totalExpenses,
    previousTotalExpenses: previousRows ? previousTotalExpenses : null,
    categories: entries,
  };
}

/**
 * The savings rate formula from features.md section 10.
 *
 * A period with no income has no meaningful rate. Returning `null` rather than
 * dividing by zero is what keeps the page from rendering `Infinity%` or NaN.
 */
function rawSavingsRate(income, expenses) {
  return income > 0 ? ((income - expenses) / income) * 100 : null;
}

export function calculateSavingsRate(income, expenses) {
  const savings = income - expenses;
  const rate = rawSavingsRate(income, expenses);

  return {
    income,
    expenses,
    savings,
    rate: rate === null ? null : round2(rate),
  };
}

/**
 * Savings-rate report plus the previous-period rate and a trend in percentage
 * points. `direction` is about whether the rate improved, not whether the
 * underlying amount grew.
 */
export function buildSavingsRate(current, previous = null) {
  const currentRate = calculateSavingsRate(current.income, current.expenses);
  const previousRate = previous
    ? {
        period: previous.period,
        ...calculateSavingsRate(previous.income, previous.expenses),
      }
    : null;

  let trend = null;
  if (previousRate && currentRate.rate !== null && previousRate.rate !== null) {
    // Use the unrounded rates for the difference, then round once. Subtracting
    // the two already-rounded display rates first can move the delta by a
    // hundredth of a point (for example 16.8335 -> 16.84 instead of 16.83).
    const delta = round2(
      rawSavingsRate(current.income, current.expenses) -
        rawSavingsRate(previous.income, previous.expenses),
    );
    trend = {
      direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat',
      delta,
    };
  }

  return {
    period: current.period,
    ...currentRate,
    previous: previousRate,
    trend,
  };
}

function summarizeBudgets(budgets) {
  const totalLimit = budgets.reduce(
    (sum, budget) => sum + budget.limitAmount,
    0,
  );
  const totalSpent = budgets.reduce((sum, budget) => sum + budget.spent, 0);
  const { utilization, level } = evaluateThresholds(totalSpent, totalLimit);

  return {
    totalLimit,
    totalSpent,
    remainingAmount: Math.max(totalLimit - totalSpent, 0),
    utilization,
    utilizationPercent: round2(utilization * 100),
    thresholdLevel: level,
  };
}

/**
 * Budget utilization for one period, reusing `toBudgetView` per budget so a
 * budget's colour band on Reports is identical to the one on Budgets.
 */
export function buildBudgetUtilization({
  period,
  budgets = [],
  previousPeriod: comparisonPeriod = null,
  previousBudgets = null,
}) {
  const summary = summarizeBudgets(budgets);

  return {
    period,
    ...summary,
    budgets: budgets.map(toBudgetView),
    previous: previousBudgets
      ? {
          period: comparisonPeriod,
          ...summarizeBudgets(previousBudgets),
        }
      : null,
  };
}

/**
 * Twelve-month income/expense series for `year`.
 *
 * Prisma groups by day and type, so the rows here are already aggregates; this
 * function only buckets those daily totals into calendar months and keeps
 * months with no activity as zero so the chart's x-axis is complete.
 */
export function buildYearlyComparison(rows, year) {
  const numericYear = Number(year);
  const months = MONTH_LABELS.map((label, index) => ({
    period: periodLabel(numericYear, index + 1),
    label,
    income: 0,
    expenses: 0,
    net: 0,
  }));

  for (const row of rows) {
    const date = row.date instanceof Date ? row.date : new Date(row.date);
    if (Number.isNaN(date.getTime())) continue;

    const period = periodForDate(date);
    if (!period.startsWith(`${numericYear}-`)) continue;

    const index = Number(period.slice(5, 7)) - 1;
    const month = months[index];
    if (!month) continue;

    const amount = amountOf(row);
    if (row.type === 'income') month.income += amount;
    if (row.type === 'expense') month.expenses += amount;
  }

  for (const month of months) {
    month.net = month.income - month.expenses;
  }

  return {
    year: numericYear,
    months,
    totalIncome: months.reduce((sum, month) => sum + month.income, 0),
    totalExpenses: months.reduce((sum, month) => sum + month.expenses, 0),
    net: months.reduce((sum, month) => sum + month.net, 0),
  };
}
