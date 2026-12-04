import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

/**
 * Reports over HTTP, against a real database.
 *
 * Refuses to run without TEST_DATABASE_URL so the cleanup below can never touch
 * the development database. The payload is checked end to end: the aggregate
 * queries, the pure report builders and the controller's query parsing.
 */
if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Integration tests must not run against the development database.\n' +
      'Create a throwaway database (e.g. a Neon dev branch) and add it to server/.env:\n' +
      '  TEST_DATABASE_URL=postgresql://...',
  );
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

vi.mock('../../src/services/aiService.js', () => ({
  suggestCategory: vi.fn().mockResolvedValue(null),
  generateMonthlySummary: vi.fn().mockResolvedValue(null),
  explainAnomaly: vi.fn().mockResolvedValue(null),
}));

const { default: app } = await import('../../src/app.js');
const { default: prisma } = await import('../../src/lib/prismaClient.js');

const TEST_EMAIL_PREFIX = 'it.report.test.';
const UNIQUE = `${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
const EMAIL = `${TEST_EMAIL_PREFIX}${UNIQUE}@example.com`;
const PASSWORD = 'integration-test-password';

let token;
let userId;
let foodId;
let transportId;

function cleanup() {
  return prisma.idempotencyKey
    .deleteMany({
      where: { user: { email: { startsWith: TEST_EMAIL_PREFIX } } },
    })
    .then(() =>
      prisma.transaction.deleteMany({
        where: { user: { email: { startsWith: TEST_EMAIL_PREFIX } } },
      }),
    )
    .then(() =>
      prisma.budget.deleteMany({
        where: { user: { email: { startsWith: TEST_EMAIL_PREFIX } } },
      }),
    )
    .then(() =>
      prisma.category.deleteMany({
        where: { user: { email: { startsWith: TEST_EMAIL_PREFIX } } },
      }),
    )
    .then(() =>
      prisma.user.deleteMany({
        where: { email: { startsWith: TEST_EMAIL_PREFIX } },
      }),
    );
}

function auth(extra = {}) {
  return { Authorization: `Bearer ${token}`, ...extra };
}

async function createTransaction({
  type,
  amount,
  date,
  description,
  categoryId,
  key,
}) {
  const res = await request(app)
    .post('/api/transactions')
    .set('Idempotency-Key', key)
    .set(auth())
    .send({ type, amount, date, description, categoryId });

  expect(res.status).toBe(201);
  return res.body.transaction;
}

beforeAll(async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set to run integration tests');
  }

  await cleanup();

  const registered = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Report Tester', email: EMAIL, password: PASSWORD });
  expect(registered.status).toBe(201);

  token = registered.body.token;
  userId = registered.body.user.id;

  const [food, transport] = await Promise.all([
    prisma.category.create({
      data: { name: `Food ${UNIQUE}`, userId },
    }),
    prisma.category.create({
      data: { name: `Transport ${UNIQUE}`, userId },
    }),
  ]);
  foodId = food.id;
  transportId = transport.id;

  // October: income 9,000; expenses 1,500.
  await createTransaction({
    type: 'income',
    amount: 900000,
    date: '2026-10-04',
    description: `October salary ${UNIQUE}`,
    key: `report-income-oct-${UNIQUE}`,
  });
  await createTransaction({
    type: 'expense',
    amount: 60000,
    date: '2026-10-10',
    description: `October food 1 ${UNIQUE}`,
    categoryId: foodId,
    key: `report-food-oct-1-${UNIQUE}`,
  });
  await createTransaction({
    type: 'expense',
    amount: 40000,
    date: '2026-10-15',
    description: `October food 2 ${UNIQUE}`,
    categoryId: foodId,
    key: `report-food-oct-2-${UNIQUE}`,
  });
  await createTransaction({
    type: 'expense',
    amount: 50000,
    date: '2026-10-20',
    description: `October transport ${UNIQUE}`,
    categoryId: transportId,
    key: `report-transport-oct-${UNIQUE}`,
  });
  // A transfer is neither income nor an expense and must not affect totals.
  await createTransaction({
    type: 'transfer',
    amount: 100000,
    date: '2026-10-25',
    description: `October transfer ${UNIQUE}`,
    key: `report-transfer-oct-${UNIQUE}`,
  });

  // September: income 8,000; expenses 500.
  await createTransaction({
    type: 'income',
    amount: 800000,
    date: '2026-09-04',
    description: `September salary ${UNIQUE}`,
    key: `report-income-sep-${UNIQUE}`,
  });
  await createTransaction({
    type: 'expense',
    amount: 30000,
    date: '2026-09-10',
    description: `September food ${UNIQUE}`,
    categoryId: foodId,
    key: `report-food-sep-${UNIQUE}`,
  });
  await createTransaction({
    type: 'expense',
    amount: 20000,
    date: '2026-09-15',
    description: `September transport ${UNIQUE}`,
    categoryId: transportId,
    key: `report-transport-sep-${UNIQUE}`,
  });

  // January still belongs to the 2026 yearly series.
  await createTransaction({
    type: 'income',
    amount: 100000,
    date: '2026-01-10',
    description: `January income ${UNIQUE}`,
    key: `report-income-jan-${UNIQUE}`,
  });

  // Budget `spent` is normally maintained by transaction creation. These rows
  // are inserted afterwards, so their spent values are set directly to the
  // figures the October/September transactions produced.
  await prisma.budget.createMany({
    data: [
      {
        userId,
        categoryId: foodId,
        period: '2026-10',
        limitAmount: 100000,
        spent: 100000,
      },
      {
        userId,
        categoryId: transportId,
        period: '2026-10',
        limitAmount: 200000,
        spent: 50000,
      },
      {
        userId,
        categoryId: foodId,
        period: '2026-09',
        limitAmount: 100000,
        spent: 50000,
      },
    ],
  });
}, 60000);

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
}, 60000);

describe('GET /api/reports', () => {
  it('returns every report type for the selected month', async () => {
    const res = await request(app)
      .get('/api/reports?period=2026-10&compare=true')
      .set(auth());

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      period: '2026-10',
      comparisonPeriod: '2026-09',
      compare: true,
    });

    expect(res.body.incomeExpense.current).toEqual({
      period: '2026-10',
      income: 900000,
      expenses: 150000,
      net: 750000,
    });
    expect(res.body.incomeExpense.previous).toEqual({
      period: '2026-09',
      income: 800000,
      expenses: 50000,
      net: 750000,
    });

    expect(res.body.categorySpending).toMatchObject({
      period: '2026-10',
      previousPeriod: '2026-09',
      totalExpenses: 150000,
      previousTotalExpenses: 50000,
    });
    expect(res.body.categorySpending.categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          categoryId: foodId,
          amount: 100000,
          percentage: 66.67,
          previousAmount: 30000,
          changePercent: 233.33,
        }),
        expect.objectContaining({
          categoryId: transportId,
          amount: 50000,
          percentage: 33.33,
          previousAmount: 20000,
          changePercent: 150,
        }),
      ]),
    );

    expect(res.body.savingsRate).toMatchObject({
      period: '2026-10',
      income: 900000,
      expenses: 150000,
      savings: 750000,
      rate: 83.33,
      previous: { period: '2026-09', rate: 93.75 },
      trend: { direction: 'down', delta: -10.42 },
    });

    expect(res.body.budgetUtilization).toMatchObject({
      period: '2026-10',
      totalLimit: 300000,
      totalSpent: 150000,
      remainingAmount: 150000,
      utilization: 0.5,
      utilizationPercent: 50,
      thresholdLevel: 'ok',
      previous: {
        period: '2026-09',
        totalLimit: 100000,
        totalSpent: 50000,
        utilizationPercent: 50,
      },
    });
    expect(res.body.budgetUtilization.budgets).toHaveLength(2);

    expect(res.body.yearlyComparison).toMatchObject({
      year: 2026,
      totalIncome: 1800000,
      totalExpenses: 200000,
      net: 1600000,
    });
    expect(res.body.yearlyComparison.months).toHaveLength(12);
    expect(res.body.yearlyComparison.months[0]).toMatchObject({
      period: '2026-01',
      income: 100000,
      expenses: 0,
    });
    expect(res.body.yearlyComparison.months[9]).toMatchObject({
      period: '2026-10',
      income: 900000,
      expenses: 150000,
    });
  });

  it('omits previous-period data when comparison is off', async () => {
    const res = await request(app)
      .get('/api/reports?period=2026-10&compare=false')
      .set(auth());

    expect(res.status).toBe(200);
    expect(res.body.comparisonPeriod).toBeNull();
    expect(res.body.incomeExpense.previous).toBeNull();
    expect(res.body.incomeExpense.change).toBeNull();
    expect(res.body.categorySpending.previousPeriod).toBeNull();
    expect(res.body.categorySpending.previousTotalExpenses).toBeNull();
    expect(res.body.savingsRate.previous).toBeNull();
    expect(res.body.savingsRate.trend).toBeNull();
    expect(res.body.budgetUtilization.previous).toBeNull();
    // The yearly view is independent of the comparison toggle.
    expect(res.body.yearlyComparison.months).toHaveLength(12);
  });

  it('returns a null savings rate for a month with no income', async () => {
    const res = await request(app)
      .get('/api/reports?period=2026-08&compare=false')
      .set(auth());

    expect(res.status).toBe(200);
    expect(res.body.savingsRate.income).toBe(0);
    expect(res.body.savingsRate.rate).toBeNull();
    expect(res.body.savingsRate.savings).toBe(0);
  });

  it('rejects a malformed period and comparison flag', async () => {
    const period = await request(app)
      .get('/api/reports?period=October')
      .set(auth());
    expect(period.status).toBe(400);
    expect(period.body.error.details.period).toMatch(/YYYY-MM/);

    const compare = await request(app)
      .get('/api/reports?period=2026-10&compare=yes')
      .set(auth());
    expect(compare.status).toBe(400);
    expect(compare.body.error.details.compare).toBeTruthy();
  });

  it('requires a session', async () => {
    const res = await request(app).get('/api/reports?period=2026-10');
    expect(res.status).toBe(401);
  });
});
