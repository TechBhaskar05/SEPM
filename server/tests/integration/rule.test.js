import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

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

const TEST_EMAIL_PREFIX = 'it.rule.test.';
const CATEGORY_PREFIX = 'it.rule.';
const UNIQUE = `${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
const PASSWORD = 'integration-test-password';

let token;
let otherToken;
let userId;
let otherUserId;
let foodCategoryId;
let travelCategoryId;
let shoppingCategoryId;
let otherCategoryId;

let firstRuleId;
let secondRuleId;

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
      prisma.financialRule.deleteMany({
        where: { user: { email: { startsWith: TEST_EMAIL_PREFIX } } },
      }),
    )
    .then(() =>
      prisma.category.deleteMany({
        where: { name: { startsWith: CATEGORY_PREFIX } },
      }),
    )
    .then(() =>
      prisma.user.deleteMany({
        where: { email: { startsWith: TEST_EMAIL_PREFIX } },
      }),
    );
}

function auth(accessToken = token) {
  return { Authorization: `Bearer ${accessToken}` };
}

function createRule(body, accessToken = token) {
  return request(app)
    .post('/api/rule-engine/rules')
    .set(auth(accessToken))
    .send(body);
}

beforeAll(async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set to run integration tests');
  }
  await cleanup();

  const registration = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Rule Tester',
      email: `${TEST_EMAIL_PREFIX}${UNIQUE}@example.com`,
      password: PASSWORD,
    });
  expect(registration.status).toBe(201);
  token = registration.body.token;
  userId = registration.body.user.id;

  const other = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Other Rule Tester',
      email: `${TEST_EMAIL_PREFIX}other.${UNIQUE}@example.com`,
      password: PASSWORD,
    });
  expect(other.status).toBe(201);
  otherToken = other.body.token;
  otherUserId = other.body.user.id;

  const [food, travel, shopping, otherCategory] = await Promise.all([
    prisma.category.create({
      data: { name: `${CATEGORY_PREFIX}food.${UNIQUE}`, userId },
    }),
    prisma.category.create({
      data: { name: `${CATEGORY_PREFIX}travel.${UNIQUE}`, userId },
    }),
    prisma.category.create({
      data: { name: `${CATEGORY_PREFIX}shopping.${UNIQUE}`, userId },
    }),
    prisma.category.create({
      data: {
        name: `${CATEGORY_PREFIX}other.${UNIQUE}`,
        userId: otherUserId,
      },
    }),
  ]);

  foodCategoryId = food.id;
  travelCategoryId = travel.id;
  shoppingCategoryId = shopping.id;
  otherCategoryId = otherCategory.id;
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe('rule routes', () => {
  it('creates a rule and appends it at the next priority by default', async () => {
    const res = await createRule({
      conditionType: 'description_contains',
      conditionValue: 'swiggy',
      actionCategoryId: foodCategoryId,
    });

    expect(res.status).toBe(201);
    expect(res.body.rule).toMatchObject({
      priority: 0,
      conditionType: 'description_contains',
      conditionValue: 'swiggy',
      actionCategoryId: foodCategoryId,
      isActive: true,
      actionCategory: { id: foodCategoryId },
    });
    firstRuleId = res.body.rule.id;
  });

  it('increments the default priority for the next rule', async () => {
    const res = await createRule({
      conditionType: 'description_contains',
      conditionValue: 'zomato',
      actionCategoryId: travelCategoryId,
    });

    expect(res.status).toBe(201);
    expect(res.body.rule.priority).toBe(1);
    secondRuleId = res.body.rule.id;
  });

  it('lists the user rules in priority order', async () => {
    const res = await request(app).get('/api/rule-engine/rules').set(auth());

    expect(res.status).toBe(200);
    expect(res.body.rules.map((rule) => rule.id)).toEqual([
      firstRuleId,
      secondRuleId,
    ]);
  });

  it('reads one rule', async () => {
    const res = await request(app)
      .get(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth());

    expect(res.status).toBe(200);
    expect(res.body.rule.id).toBe(firstRuleId);
  });

  it('updates priority and active state', async () => {
    const res = await request(app)
      .patch(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth())
      .send({ priority: 5, isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.rule).toMatchObject({
      id: firstRuleId,
      priority: 5,
      isActive: false,
    });
  });

  it('reorders the rules', async () => {
    const res = await request(app)
      .patch('/api/rule-engine/rules/reorder')
      .set(auth())
      .send({ ruleIds: [secondRuleId, firstRuleId] });

    expect(res.status).toBe(200);
    expect(res.body.rules.map((rule) => rule.id)).toEqual([
      secondRuleId,
      firstRuleId,
    ]);
    expect(res.body.rules.map((rule) => rule.priority)).toEqual([0, 1]);
  });

  it('deletes a rule', async () => {
    const removed = await request(app)
      .delete(`/api/rule-engine/rules/${secondRuleId}`)
      .set(auth());
    expect(removed.status).toBe(204);

    const missing = await request(app)
      .get(`/api/rule-engine/rules/${secondRuleId}`)
      .set(auth());
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
  });

  it("404s for another user's rule without revealing its id", async () => {
    const read = await request(app)
      .get(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth(otherToken));
    expect(read.status).toBe(404);
    expect(read.body.error.code).toBe('NOT_FOUND');

    const update = await request(app)
      .patch(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth(otherToken))
      .send({ priority: 99 });
    expect(update.status).toBe(404);

    const remove = await request(app)
      .delete(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth(otherToken));
    expect(remove.status).toBe(404);
  });

  it("rejects another user's category when creating or updating a rule", async () => {
    const create = await createRule({
      conditionType: 'description_contains',
      conditionValue: 'coffee',
      actionCategoryId: otherCategoryId,
    });
    expect(create.status).toBe(400);
    expect(create.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Category not found',
    });

    const update = await request(app)
      .patch(`/api/rule-engine/rules/${firstRuleId}`)
      .set(auth())
      .send({ actionCategoryId: otherCategoryId });
    expect(update.status).toBe(400);
    expect(update.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('applies the highest-priority matching rule end to end', async () => {
    const high = await createRule({
      priority: 100,
      conditionType: 'description_contains',
      conditionValue: 'coffee',
      actionCategoryId: shoppingCategoryId,
    });
    expect(high.status).toBe(201);

    const low = await createRule({
      priority: 101,
      conditionType: 'description_contains',
      conditionValue: 'coffee',
      actionCategoryId: travelCategoryId,
    });
    expect(low.status).toBe(201);

    const res = await request(app)
      .post('/api/transactions')
      .set('Idempotency-Key', randomUUID())
      .set(auth())
      .send({
        type: 'expense',
        amount: 45000,
        description: 'Morning coffee',
        date: '2026-01-15',
      });

    expect(res.status).toBe(201);
    expect(res.body.transaction.categoryId).toBe(shoppingCategoryId);
    expect(res.body.transaction.source).toBe('rule');
    expect(res.body.transaction.category).toMatchObject({
      id: shoppingCategoryId,
    });
  });
});
