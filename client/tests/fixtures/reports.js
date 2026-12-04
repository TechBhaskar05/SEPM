import {
  buildBudgetUtilization,
  buildCategorySpending,
  buildIncomeVsExpenditure,
  buildMonthlyIncomeExpense,
  buildSavingsRate,
  buildYearlyComparison,
  previousPeriod,
} from '../../../server/src/services/reportMath.js';

/**
 * Report payload fixtures built by the server's real pure report maths.
 *
 * The page renders derived percentages, thresholds and trends, so hand-writing
 * those fields would let a fixture keep passing after the server's rounding or
 * comparison rules changed. `reportMath.js` has no Prisma import, so it loads
 * in jsdom with nothing mocked.
 */

const USER_ID = 'user-1';
const FOOD = { id: 'cat-food', name: 'Food & Dining' };
const TRANSPORT = { id: 'cat-transport', name: 'Transport' };
const CATEGORIES = [FOOD, TRANSPORT];

function totals(income, expenses) {
  return [
    { type: 'income', _sum: { amount: income } },
    { type: 'expense', _sum: { amount: expenses } },
  ];
}

function budgetRow({ id, category, period, limitAmount, spent }) {
  return {
    id,
    userId: USER_ID,
    categoryId: category.id,
    period,
    limitAmount,
    spent,
    category,
  };
}

function dateIn(period, day = '15') {
  return new Date(`${period}-${day}T00:00:00.000Z`);
}

/**
 * @param {object} overrides
 * @param {string} [overrides.period]
 * @param {boolean} [overrides.compare]
 * @param {number} [overrides.currentIncome]
 * @param {number} [overrides.currentExpenses]
 * @param {number} [overrides.previousIncome]
 * @param {number} [overrides.previousExpenses]
 * @returns {object} The exact payload GET /api/reports returns.
 */
export function reportFixture({
  period = '2026-10',
  compare = true,
  currentIncome = 900000,
  currentExpenses = 350000,
  previousIncome = 800000,
  previousExpenses = 400000,
} = {}) {
  const comparisonPeriod = previousPeriod(period);
  const current = buildMonthlyIncomeExpense(
    totals(currentIncome, currentExpenses),
    period,
  );
  const previous = compare
    ? buildMonthlyIncomeExpense(
        totals(previousIncome, previousExpenses),
        comparisonPeriod,
      )
    : null;

  const currentBudgets = [
    budgetRow({
      id: 'budget-food',
      category: FOOD,
      period,
      limitAmount: 100000,
      spent: 80000,
    }),
    budgetRow({
      id: 'budget-transport',
      category: TRANSPORT,
      period,
      limitAmount: 200000,
      spent: 120000,
    }),
  ];
  const previousBudgets = compare
    ? [
        budgetRow({
          id: 'budget-food-previous',
          category: FOOD,
          period: comparisonPeriod,
          limitAmount: 100000,
          spent: 40000,
        }),
      ]
    : null;

  return {
    period,
    comparisonPeriod: compare ? comparisonPeriod : null,
    compare,
    incomeExpense: buildIncomeVsExpenditure(current, previous),
    categorySpending: buildCategorySpending({
      period,
      categories: CATEGORIES,
      totalExpenses: currentExpenses,
      previousPeriod: comparisonPeriod,
      previousRows: compare
        ? [
            { categoryId: FOOD.id, _sum: { amount: 300000 } },
            { categoryId: null, _sum: { amount: 100000 } },
          ]
        : null,
      previousTotalExpenses: compare ? previousExpenses : 0,
      rows: [
        { categoryId: FOOD.id, _sum: { amount: 250000 } },
        { categoryId: null, _sum: { amount: 100000 } },
      ],
    }),
    savingsRate: buildSavingsRate(current, previous),
    budgetUtilization: buildBudgetUtilization({
      period,
      budgets: currentBudgets,
      previousPeriod: comparisonPeriod,
      previousBudgets,
    }),
    yearlyComparison: buildYearlyComparison(
      [
        {
          date: dateIn(period),
          type: 'income',
          _sum: { amount: currentIncome },
        },
        {
          date: dateIn(period, '20'),
          type: 'expense',
          _sum: { amount: currentExpenses },
        },
        {
          date: dateIn(comparisonPeriod),
          type: 'income',
          _sum: { amount: previousIncome },
        },
        {
          date: dateIn(comparisonPeriod, '20'),
          type: 'expense',
          _sum: { amount: previousExpenses },
        },
      ],
      period.slice(0, 4),
    ),
  };
}
