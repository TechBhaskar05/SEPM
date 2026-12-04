import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/prismaClient.js', () => ({
  default: {
    budget: { findMany: vi.fn() },
    category: { findFirst: vi.fn(), findMany: vi.fn() },
    transaction: { groupBy: vi.fn() },
  },
}));

vi.mock('../../src/services/aiService.js', () => ({
  explainAnomaly: vi.fn(),
}));

const prisma = (await import('../../src/lib/prismaClient.js')).default;
const { explainAnomaly } = await import('../../src/services/aiService.js');
const { getCategoryForecast, getReports, nextPeriod, trailingPeriods } =
  await import('../../src/services/reportService.js');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const CATEGORY_ID = '33333333-3333-3333-3333-333333333333';
const CATEGORY = { id: CATEGORY_ID, name: 'Food & Dining' };
const TRANSPORT_ID = '44444444-4444-4444-4444-444444444444';

beforeEach(() => {
  prisma.budget.findMany.mockReset();
  prisma.category.findFirst.mockReset();
  prisma.category.findMany.mockReset();
  prisma.transaction.groupBy.mockReset();
  explainAnomaly.mockReset();
  prisma.budget.findMany.mockResolvedValue([]);
  prisma.category.findFirst.mockResolvedValue(CATEGORY);
  prisma.category.findMany.mockResolvedValue([CATEGORY]);
  prisma.transaction.groupBy.mockResolvedValue([]);
  explainAnomaly.mockResolvedValue(null);
});

describe('period helpers — pure', () => {
  it('builds a contiguous trailing window, oldest first', () => {
    expect(trailingPeriods('2026-02', 4)).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });

  it('rolls December into January', () => {
    expect(nextPeriod('2026-12')).toBe('2027-01');
    expect(nextPeriod('2026-10')).toBe('2026-11');
  });
});

describe('getCategoryForecast', () => {
  it('buckets daily totals into months and forecasts the next period', async () => {
    prisma.transaction.groupBy.mockResolvedValue([
      { date: new Date('2026-08-15T00:00:00.000Z'), _sum: { amount: 10000 } },
      { date: new Date('2026-08-20T00:00:00.000Z'), _sum: { amount: 5000 } },
      { date: new Date('2026-09-10T00:00:00.000Z'), _sum: { amount: 20000 } },
      { date: new Date('2026-10-01T00:00:00.000Z'), _sum: { amount: 30000 } },
    ]);

    const report = await getCategoryForecast(USER_ID, {
      categoryId: CATEGORY_ID,
      months: 3,
      period: '2026-10',
    });

    expect(report).toEqual({
      category: CATEGORY,
      period: '2026-10',
      history: [
        { period: '2026-08', amount: 15000 },
        { period: '2026-09', amount: 20000 },
        { period: '2026-10', amount: 30000 },
      ],
      // (₹150 + ₹200 + ₹300) / 3 = ₹216.666... -> ₹216.67 (21667 paise)
      forecast: {
        period: '2026-11',
        amount: 21667,
        method: 'moving_average',
        window: 3,
      },
      anomaly: {
        detected: false,
        currentSpend: 30000,
        historicalAverage: 17500,
        explanation: null,
      },
    });
    expect(explainAnomaly).not.toHaveBeenCalled();
  });

  it('flags a spend above twice the prior average and attaches an explanation', async () => {
    prisma.transaction.groupBy.mockResolvedValue([
      { date: new Date('2026-08-15T00:00:00.000Z'), _sum: { amount: 10000 } },
      { date: new Date('2026-09-10T00:00:00.000Z'), _sum: { amount: 10000 } },
      { date: new Date('2026-10-01T00:00:00.000Z'), _sum: { amount: 60000 } },
    ]);
    explainAnomaly.mockResolvedValue('Food spending was six times usual.');

    const report = await getCategoryForecast(USER_ID, {
      categoryId: CATEGORY_ID,
      months: 3,
      period: '2026-10',
    });

    expect(report.anomaly).toEqual({
      detected: true,
      currentSpend: 60000,
      historicalAverage: 10000,
      explanation: 'Food spending was six times usual.',
    });
    expect(explainAnomaly).toHaveBeenCalledWith('Food & Dining', 60000, 10000);
  });

  it('does not flag an anomaly without at least one prior month', async () => {
    prisma.transaction.groupBy.mockResolvedValue([
      { date: new Date('2026-10-01T00:00:00.000Z'), _sum: { amount: 60000 } },
    ]);

    const report = await getCategoryForecast(USER_ID, {
      categoryId: CATEGORY_ID,
      months: 1,
      period: '2026-10',
    });

    expect(report.anomaly).toEqual({
      detected: false,
      currentSpend: 60000,
      historicalAverage: null,
      explanation: null,
    });
    expect(explainAnomaly).not.toHaveBeenCalled();
  });

  it('keeps months with no spend in the history as zero', async () => {
    prisma.transaction.groupBy.mockResolvedValue([
      { date: new Date('2026-08-15T00:00:00.000Z'), _sum: { amount: 12000 } },
    ]);

    const { history } = await getCategoryForecast(USER_ID, {
      categoryId: CATEGORY_ID,
      months: 3,
      period: '2026-10',
    });

    expect(history).toEqual([
      { period: '2026-08', amount: 12000 },
      { period: '2026-09', amount: 0 },
      { period: '2026-10', amount: 0 },
    ]);
  });

  it('queries only expense rows for this user and category in the window', async () => {
    await getCategoryForecast(USER_ID, {
      categoryId: CATEGORY_ID,
      months: 3,
      period: '2026-10',
    });

    expect(prisma.transaction.groupBy).toHaveBeenCalledWith({
      by: ['date'],
      where: {
        userId: USER_ID,
        categoryId: CATEGORY_ID,
        type: 'expense',
        date: {
          gte: new Date('2026-08-01T00:00:00.000Z'),
          lt: new Date('2026-11-01T00:00:00.000Z'),
        },
      },
      _sum: { amount: true },
    });
  });

  it('allows a system category but rejects an unknown one', async () => {
    await getCategoryForecast(USER_ID, { categoryId: CATEGORY_ID });
    expect(prisma.category.findFirst).toHaveBeenCalledWith({
      where: {
        id: CATEGORY_ID,
        OR: [{ userId: USER_ID }, { userId: null }],
      },
      select: { id: true, name: true },
    });

    prisma.category.findFirst.mockResolvedValue(null);
    await expect(
      getCategoryForecast(USER_ID, { categoryId: CATEGORY_ID }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

/**
 * Routes the report service's parallel groupBy reads by their shape. The
 * date,type call is the yearly series; the categoryId calls are current versus
 * previous period, distinguished by the lower date bound.
 */
function mockReportQueries({
  currentTotals = [],
  currentCategoryRows = [],
  previousTotals = [],
  previousCategoryRows = [],
  yearlyRows = [],
  budgetsByPeriod = {},
} = {}) {
  prisma.transaction.groupBy.mockImplementation((args) => {
    if (args.by.includes('date') && args.by.includes('type')) {
      return Promise.resolve(yearlyRows);
    }

    const start = args.where.date.gte.toISOString();
    const isCurrent = start === '2026-10-01T00:00:00.000Z';

    if (args.by.includes('categoryId')) {
      return Promise.resolve(
        isCurrent ? currentCategoryRows : previousCategoryRows,
      );
    }

    return Promise.resolve(isCurrent ? currentTotals : previousTotals);
  });

  prisma.budget.findMany.mockImplementation((args) =>
    Promise.resolve(budgetsByPeriod[args.where.period] ?? []),
  );
  prisma.category.findMany.mockResolvedValue([
    CATEGORY,
    { id: TRANSPORT_ID, name: 'Transport' },
  ]);
}

function budgetRow({
  id,
  category = CATEGORY,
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

describe('getReports', () => {
  it('builds every report type from the aggregate queries', async () => {
    mockReportQueries({
      currentTotals: [
        { type: 'income', _sum: { amount: 900000 } },
        { type: 'expense', _sum: { amount: 350000 } },
      ],
      currentCategoryRows: [
        { categoryId: CATEGORY_ID, _sum: { amount: 250000 } },
        { categoryId: null, _sum: { amount: 100000 } },
      ],
      previousTotals: [
        { type: 'income', _sum: { amount: 800000 } },
        { type: 'expense', _sum: { amount: 400000 } },
      ],
      previousCategoryRows: [
        { categoryId: CATEGORY_ID, _sum: { amount: 300000 } },
      ],
      yearlyRows: [
        {
          date: new Date('2026-10-05T00:00:00.000Z'),
          type: 'income',
          _sum: { amount: 900000 },
        },
        {
          date: new Date('2026-10-20T00:00:00.000Z'),
          type: 'expense',
          _sum: { amount: 350000 },
        },
      ],
      budgetsByPeriod: {
        '2026-10': [budgetRow({ id: 'b1', spent: 80000, limitAmount: 100000 })],
        '2026-09': [
          budgetRow({
            id: 'b2',
            period: '2026-09',
            spent: 40000,
            limitAmount: 100000,
          }),
        ],
      },
    });

    const report = await getReports(USER_ID, {
      period: '2026-10',
      compare: true,
    });

    expect(report.period).toBe('2026-10');
    expect(report.comparisonPeriod).toBe('2026-09');
    expect(report.compare).toBe(true);
    expect(report.incomeExpense).toMatchObject({
      current: { income: 900000, expenses: 350000, net: 550000 },
      previous: { period: '2026-09', income: 800000, expenses: 400000 },
      change: { income: 100000, expenses: -50000, net: 150000 },
    });
    expect(report.categorySpending).toMatchObject({
      period: '2026-10',
      previousPeriod: '2026-09',
      totalExpenses: 350000,
      previousTotalExpenses: 400000,
    });
    expect(report.categorySpending.categories[0]).toMatchObject({
      categoryId: CATEGORY_ID,
      categoryName: 'Food & Dining',
      amount: 250000,
      percentage: 71.43,
      previousAmount: 300000,
      changePercent: -16.67,
    });
    expect(report.savingsRate).toMatchObject({
      period: '2026-10',
      rate: 61.11,
      previous: { period: '2026-09', rate: 50 },
      trend: { direction: 'up', delta: 11.11 },
    });
    expect(report.budgetUtilization).toMatchObject({
      period: '2026-10',
      totalLimit: 100000,
      totalSpent: 80000,
      utilizationPercent: 80,
      thresholdLevel: 'approaching',
      previous: { period: '2026-09', utilizationPercent: 40 },
    });
    expect(report.budgetUtilization.budgets[0]).toMatchObject({
      id: 'b1',
      utilizationPercent: 80,
      thresholdLevel: 'approaching',
    });
    expect(report.yearlyComparison).toMatchObject({
      year: 2026,
      totalIncome: 900000,
      totalExpenses: 350000,
      net: 550000,
    });
    expect(report.yearlyComparison.months).toHaveLength(12);
  });

  it('scopes each aggregate to the user and its own date window', async () => {
    mockReportQueries();

    await getReports(USER_ID, { period: '2026-10', compare: true });

    expect(prisma.transaction.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['type'],
        where: {
          userId: USER_ID,
          date: {
            gte: new Date('2026-10-01T00:00:00.000Z'),
            lt: new Date('2026-11-01T00:00:00.000Z'),
          },
        },
      }),
    );
    expect(prisma.transaction.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['categoryId'],
        where: {
          userId: USER_ID,
          type: 'expense',
          date: {
            gte: new Date('2026-10-01T00:00:00.000Z'),
            lt: new Date('2026-11-01T00:00:00.000Z'),
          },
        },
      }),
    );
    expect(prisma.transaction.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['date', 'type'],
        where: {
          userId: USER_ID,
          date: {
            gte: new Date('2026-01-01T00:00:00.000Z'),
            lt: new Date('2027-01-01T00:00:00.000Z'),
          },
        },
      }),
    );
    expect(prisma.budget.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: USER_ID, period: '2026-10' },
      }),
    );
    expect(prisma.category.findMany).toHaveBeenCalledWith({
      where: { OR: [{ userId: USER_ID }, { userId: null }] },
      select: { id: true, name: true },
    });
  });

  it('skips every previous-period read when comparison is off', async () => {
    mockReportQueries();

    const report = await getReports(USER_ID, {
      period: '2026-10',
      compare: false,
    });

    expect(report.comparisonPeriod).toBeNull();
    expect(report.incomeExpense.previous).toBeNull();
    expect(report.incomeExpense.change).toBeNull();
    expect(report.categorySpending.previousPeriod).toBeNull();
    expect(report.categorySpending.previousTotalExpenses).toBeNull();
    expect(report.savingsRate.previous).toBeNull();
    expect(report.savingsRate.trend).toBeNull();
    expect(report.budgetUtilization.previous).toBeNull();
    expect(prisma.transaction.groupBy).toHaveBeenCalledTimes(3);
    expect(prisma.budget.findMany).toHaveBeenCalledTimes(1);
  });

  it('defaults to the current UTC month and comparison on', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-19T12:00:00.000Z'));

    try {
      mockReportQueries();
      const report = await getReports(USER_ID);

      expect(report.period).toBe('2026-10');
      expect(report.compare).toBe(true);
      expect(report.comparisonPeriod).toBe('2026-09');
    } finally {
      vi.useRealTimers();
    }
  });
});
