import 'dotenv/config';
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

const TEST_EMAIL_PREFIX = 'it.category.test.';
const CATEGORY_PREFIX = 'it.category.';
const UNIQUE = `${Date.now()}.${Math.random().toString(36).slice(2, 10)}`;
const PASSWORD = 'integration-test-password';

let token;
let userId;
let ownCategoryId;
let systemCategoryId;
let otherCategoryId;

function cleanup() {
  return prisma.category
    .deleteMany({ where: { name: { startsWith: CATEGORY_PREFIX } } })
    .then(() =>
      prisma.user.deleteMany({
        where: { email: { startsWith: TEST_EMAIL_PREFIX } },
      }),
    );
}

beforeAll(async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set to run integration tests');
  }
  await cleanup();

  const registration = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Category Tester',
      email: `${TEST_EMAIL_PREFIX}${UNIQUE}@example.com`,
      password: PASSWORD,
    });
  expect(registration.status).toBe(201);
  token = registration.body.token;
  userId = registration.body.user.id;

  const other = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Other Category Tester',
      email: `${TEST_EMAIL_PREFIX}other.${UNIQUE}@example.com`,
      password: PASSWORD,
    });
  expect(other.status).toBe(201);

  const own = await prisma.category.create({
    data: { name: `${CATEGORY_PREFIX}own.${UNIQUE}`, userId },
  });
  ownCategoryId = own.id;

  const system = await prisma.category.create({
    data: { name: `${CATEGORY_PREFIX}system.${UNIQUE}`, userId: null },
  });
  systemCategoryId = system.id;

  const otherCategory = await prisma.category.create({
    data: {
      name: `${CATEGORY_PREFIX}other.${UNIQUE}`,
      userId: other.body.user.id,
    },
  });
  otherCategoryId = otherCategory.id;
});

afterAll(async () => {
  await cleanup();
  await prisma.$disconnect();
});

describe('GET /api/categories', () => {
  it('returns the user categories and system defaults in one sorted list', async () => {
    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);

    const names = res.body.categories.map((category) => category.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('includes the user category and system category with the derived flag', async () => {
    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);

    expect(res.body.categories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: ownCategoryId,
          system: false,
        }),
        expect.objectContaining({
          id: systemCategoryId,
          system: true,
        }),
      ]),
    );
  });

  it("excludes another user's category", async () => {
    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);

    expect(
      res.body.categories.some((category) => category.id === otherCategoryId),
    ).toBe(false);
  });

  it('does not expose ownership ids in the category payload', async () => {
    const res = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);

    for (const category of res.body.categories) {
      expect(Object.keys(category).sort()).toEqual(['id', 'name', 'system']);
    }
  });
});
