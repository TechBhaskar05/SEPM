import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/prismaClient.js', () => ({
  default: {
    category: { findFirst: vi.fn() },
    transaction: { groupBy: vi.fn() },
  },
}));

vi.mock('../../src/services/aiService.js', () => ({
  explainAnomaly: vi.fn(),
}));

const prisma = (await import('../../src/lib/prismaClient.js')).default;
const { explainAnomaly } = await import('../../src/services/aiService.js');
const { getCategoryForecast, nextPeriod, trailingPeriods } =
  await import('../../src/services/reportService.js');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const CATEGORY_ID = '33333333-3333-3333-3333-333333333333';
const CATEGORY = { id: CATEGORY_ID, name: 'Food & Dining' };

beforeEach(() => {
  prisma.category.findFirst.mockReset();
  prisma.transaction.groupBy.mockReset();
  explainAnomaly.mockReset();
  prisma.category.findFirst.mockResolvedValue(CATEGORY);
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
