import { describe, expect, it } from 'vitest';

import {
  buildBudgetUtilization,
  buildCategorySpending,
  buildIncomeVsExpenditure,
  buildMonthlyIncomeExpense,
  buildSavingsRate,
  buildYearlyComparison,
  calculateSavingsRate,
  previousPeriod,
  yearRange,
} from '../../src/services/reportMath.js';

const USER_ID = '11111111-1111-1111-1111-111111111111';
const FOOD_ID = '33333333-3333-3333-3333-333333333333';
const TRANSPORT_ID = '44444444-4444-4444-4444-444444444444';
const CATEGORIES = [
  { id: FOOD_ID, name: 'Food & Dining' },
  { id: TRANSPORT_ID, name: 'Transport' },
];

function totals(income, expenses) {
  return [
    { type: 'income', _sum: { amount: income } },
    { type: 'expense', _sum: { amount: expenses } },
    // A transfer is neither income nor an expense.
    { type: 'transfer', _sum: { amount: 50000 } },
  ];
}

function budget({
  id,
  category = CATEGORIES[0],
  period = '2026-10',
  limitAmount = 100000,
  spent = 0,
}) {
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

describe('period helpers — pure', () => {
  it('moves to the previous month and rolls January into December', () => {
    expect(previousPeriod('2026-10')).toBe('2026-09');
    expect(previousPeriod('2026-01')).toBe('2025-12');
  });

  it('returns UTC year bounds', () => {
    const bounds = yearRange('2026-10');

    expect(bounds.year).toBe(2026);
    expect(bounds.start.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(bounds.end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('monthly income, expenses and income vs expenditure — pure', () => {
  it('sums income and expenses and ignores transfers', () => {
    expect(
      buildMonthlyIncomeExpense(totals(900000, 350000), '2026-10'),
    ).toEqual({
      period: '2026-10',
      income: 900000,
      expenses: 350000,
      net: 550000,
    });
  });

  it('builds the previous period and signed changes', () => {
    const current = buildMonthlyIncomeExpense(
      totals(900000, 350000),
      '2026-10',
    );
    const previous = buildMonthlyIncomeExpense(
      totals(800000, 400000),
      '2026-09',
    );

    expect(buildIncomeVsExpenditure(current, previous)).toEqual({
      period: '2026-10',
      current,
      previous,
      change: {
        income: 100000,
        expenses: -50000,
        net: 150000,
      },
    });
  });

  it('leaves the comparison null when it was not requested', () => {
    const current = buildMonthlyIncomeExpense(
      totals(900000, 350000),
      '2026-10',
    );

    expect(buildIncomeVsExpenditure(current).previous).toBeNull();
    expect(buildIncomeVsExpenditure(current).change).toBeNull();
  });
});

describe('category spending — pure', () => {
  it('resolves names, computes shares and sorts by current spend', () => {
    const report = buildCategorySpending({
      period: '2026-10',
      categories: CATEGORIES,
      totalExpenses: 100000,
      rows: [
        { categoryId: FOOD_ID, _sum: { amount: 60000 } },
        { categoryId: null, _sum: { amount: 40000 } },
      ],
    });

    expect(report.categories).toEqual([
      {
        categoryId: FOOD_ID,
        categoryName: 'Food & Dining',
        amount: 60000,
        percentage: 60,
      },
      {
        categoryId: null,
        categoryName: 'Uncategorised',
        amount: 40000,
        percentage: 40,
      },
    ]);
    expect(report.previousTotalExpenses).toBeNull();
  });

  it('keeps previous-only categories and signs the change', () => {
    const report = buildCategorySpending({
      period: '2026-10',
      previousPeriod: '2026-09',
      categories: CATEGORIES,
      totalExpenses: 100000,
      previousTotalExpenses: 50000,
      rows: [
        { categoryId: FOOD_ID, _sum: { amount: 60000 } },
        { categoryId: null, _sum: { amount: 40000 } },
      ],
      previousRows: [
        { categoryId: FOOD_ID, _sum: { amount: 30000 } },
        { categoryId: TRANSPORT_ID, _sum: { amount: 20000 } },
      ],
    });

    expect(report.previousPeriod).toBe('2026-09');
    expect(report.previousTotalExpenses).toBe(50000);
    expect(report.categories).toEqual([
      {
        categoryId: FOOD_ID,
        categoryName: 'Food & Dining',
        amount: 60000,
        percentage: 60,
        previousAmount: 30000,
        changePercent: 100,
      },
      {
        categoryId: null,
        categoryName: 'Uncategorised',
        amount: 40000,
        percentage: 40,
        previousAmount: 0,
        changePercent: null,
      },
      {
        categoryId: TRANSPORT_ID,
        categoryName: 'Transport',
        amount: 0,
        percentage: 0,
        previousAmount: 20000,
        changePercent: -100,
      },
    ]);
  });

  it('falls back for an unknown category and handles an empty total', () => {
    const [entry] = buildCategorySpending({
      period: '2026-10',
      categories: [],
      totalExpenses: 0,
      rows: [{ categoryId: FOOD_ID, _sum: { amount: 0 } }],
    }).categories;

    expect(entry.categoryName).toBe('Unknown category');
    expect(entry.percentage).toBe(0);
  });
});

describe('savings rate — pure', () => {
  it('uses (income - expenses) / income as a percentage', () => {
    expect(calculateSavingsRate(900000, 350000)).toEqual({
      income: 900000,
      expenses: 350000,
      savings: 550000,
      rate: 61.11,
    });
  });

  it('allows a negative rate when spending exceeds income', () => {
    expect(calculateSavingsRate(50000, 60000)).toMatchObject({
      savings: -10000,
      rate: -20,
    });
  });

  it('returns a null rate with no income instead of NaN or Infinity', () => {
    const result = calculateSavingsRate(0, 60000);

    expect(result.savings).toBe(-60000);
    expect(result.rate).toBeNull();
    expect(Number.isNaN(result.rate)).toBe(false);
  });

  it('reports an up, down or flat trend in percentage points', () => {
    const current = buildMonthlyIncomeExpense(
      totals(900000, 350000),
      '2026-10',
    );

    expect(
      buildSavingsRate(
        current,
        buildMonthlyIncomeExpense(totals(800000, 400000), '2026-09'),
      ).trend,
    ).toEqual({ direction: 'up', delta: 11.11 });

    expect(
      buildSavingsRate(
        current,
        buildMonthlyIncomeExpense(totals(900000, 100000), '2026-09'),
      ).trend,
    ).toEqual({ direction: 'down', delta: -27.78 });

    expect(
      buildSavingsRate(
        current,
        buildMonthlyIncomeExpense(totals(1000000, 389000), '2026-09'),
      ).trend,
    ).toEqual({ direction: 'up', delta: 0.01 });
  });

  it('calculates the trend from unrounded rates, not the display rates', () => {
    const trend = buildSavingsRate(
      buildMonthlyIncomeExpense(totals(10300000, 2149850), '2026-10'),
      buildMonthlyIncomeExpense(totals(8500000, 3205000), '2026-09'),
    ).trend;

    // Raw rates are 79.1277% and 62.2941%, a difference of 16.8335 -> 16.83.
    // Subtracting the rounded 79.13 and 62.29 first would incorrectly give
    // 16.84.
    expect(trend).toEqual({ direction: 'up', delta: 16.83 });
  });

  it('has no trend when either period has no meaningful rate', () => {
    const current = buildMonthlyIncomeExpense(totals(0, 1000), '2026-10');
    const previous = buildMonthlyIncomeExpense(totals(1000, 500), '2026-09');

    expect(buildSavingsRate(current, previous).trend).toBeNull();
  });
});

describe('budget utilization — pure', () => {
  it('sums the period budgets and reuses the per-budget view', () => {
    const report = buildBudgetUtilization({
      period: '2026-10',
      previousPeriod: '2026-09',
      budgets: [
        budget({ id: 'b1', spent: 80000, limitAmount: 100000 }),
        budget({
          id: 'b2',
          category: CATEGORIES[1],
          spent: 120000,
          limitAmount: 100000,
        }),
      ],
      previousBudgets: [
        budget({
          id: 'b3',
          period: '2026-09',
          spent: 50000,
          limitAmount: 100000,
        }),
      ],
    });

    expect(report).toMatchObject({
      period: '2026-10',
      totalLimit: 200000,
      totalSpent: 200000,
      remainingAmount: 0,
      utilization: 1,
      utilizationPercent: 100,
      thresholdLevel: 'exceeded',
    });
    expect(report.budgets[0]).toMatchObject({
      remainingAmount: 20000,
      utilizationPercent: 80,
      thresholdLevel: 'approaching',
    });
    expect(report.budgets[1]).toMatchObject({
      remainingAmount: 0,
      utilizationPercent: 120,
      thresholdLevel: 'exceeded',
    });
    expect(report.previous).toMatchObject({
      period: '2026-09',
      totalLimit: 100000,
      totalSpent: 50000,
      utilizationPercent: 50,
      thresholdLevel: 'ok',
    });
  });

  it('handles no budgets without dividing by zero', () => {
    const report = buildBudgetUtilization({ period: '2026-10' });

    expect(report).toMatchObject({
      totalLimit: 0,
      totalSpent: 0,
      remainingAmount: 0,
      utilization: 0,
      utilizationPercent: 0,
      thresholdLevel: 'ok',
      budgets: [],
      previous: null,
    });
  });

  it('keeps a previous period of empty budgets as zeroes, not null', () => {
    const report = buildBudgetUtilization({
      period: '2026-10',
      previousPeriod: '2026-09',
      previousBudgets: [],
    });

    expect(report.previous).toEqual({
      period: '2026-09',
      totalLimit: 0,
      totalSpent: 0,
      remainingAmount: 0,
      utilization: 0,
      utilizationPercent: 0,
      thresholdLevel: 'ok',
    });
  });
});

describe('yearly comparison — pure', () => {
  it('fills all twelve months and buckets daily rows', () => {
    const report = buildYearlyComparison(
      [
        {
          date: new Date('2026-01-05T00:00:00.000Z'),
          type: 'income',
          _sum: { amount: 900000 },
        },
        {
          date: new Date('2026-01-20T00:00:00.000Z'),
          type: 'expense',
          _sum: { amount: 350000 },
        },
        {
          date: new Date('2026-02-02T00:00:00.000Z'),
          type: 'expense',
          _sum: { amount: 100000 },
        },
        {
          date: new Date('2026-02-03T00:00:00.000Z'),
          type: 'transfer',
          _sum: { amount: 50000 },
        },
        {
          date: new Date('2025-12-31T00:00:00.000Z'),
          type: 'income',
          _sum: { amount: 999999 },
        },
      ],
      2026,
    );

    expect(report.year).toBe(2026);
    expect(report.months).toHaveLength(12);
    expect(report.months[0]).toEqual({
      period: '2026-01',
      label: 'Jan',
      income: 900000,
      expenses: 350000,
      net: 550000,
    });
    expect(report.months[1]).toEqual({
      period: '2026-02',
      label: 'Feb',
      income: 0,
      expenses: 100000,
      net: -100000,
    });
    expect(report.months[11]).toMatchObject({
      period: '2026-12',
      label: 'Dec',
    });
    expect(report.totalIncome).toBe(900000);
    expect(report.totalExpenses).toBe(450000);
    expect(report.net).toBe(450000);
  });

  it('accepts a string year and ignores an invalid date row', () => {
    const report = buildYearlyComparison(
      [
        { date: 'not-a-date', type: 'income', _sum: { amount: 1000 } },
        {
          date: new Date('2026-12-31T00:00:00.000Z'),
          type: 'income',
          _sum: { amount: 2000 },
        },
      ],
      '2026',
    );

    expect(report.year).toBe(2026);
    expect(report.months[11].income).toBe(2000);
  });
});
