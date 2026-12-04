import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/prismaClient.js', () => ({
  default: {
    category: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

const prisma = (await import('../../src/lib/prismaClient.js')).default;
const { assertCategoryUsable, listCategoriesForUser } =
  await import('../../src/services/categoryService.js');

const USER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER_ID = '22222222-2222-2222-2222-222222222222';
const CATEGORY_ID = '33333333-3333-3333-3333-333333333333';

beforeEach(() => {
  vi.clearAllMocks();
  prisma.category.findMany.mockResolvedValue([]);
  prisma.category.findUnique.mockResolvedValue(null);
});

describe('listCategoriesForUser', () => {
  it('asks for the user categories and the system defaults only', async () => {
    await listCategoriesForUser(USER_ID);

    expect(prisma.category.findMany).toHaveBeenCalledWith({
      where: { OR: [{ userId: null }, { userId: USER_ID }] },
      select: { id: true, name: true, userId: true },
    });
  });

  it('interleaves personal and system categories in one alphabetical list', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'personal-food', name: 'Food', userId: USER_ID },
      { id: 'system-bills', name: 'Bills', userId: null },
      { id: 'personal-zoo', name: 'Zoo', userId: USER_ID },
      { id: 'system-travel', name: 'Travel', userId: null },
    ]);

    await expect(listCategoriesForUser(USER_ID)).resolves.toEqual([
      { id: 'system-bills', name: 'Bills', system: true },
      { id: 'personal-food', name: 'Food', system: false },
      { id: 'system-travel', name: 'Travel', system: true },
      { id: 'personal-zoo', name: 'Zoo', system: false },
    ]);
  });

  it('marks personal and system categories with a derived flag', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'own', name: 'Own', userId: USER_ID },
      { id: 'system', name: 'System', userId: null },
    ]);

    const categories = await listCategoriesForUser(USER_ID);

    expect(categories).toEqual([
      { id: 'own', name: 'Own', system: false },
      { id: 'system', name: 'System', system: true },
    ]);
  });

  it('returns an empty list when the database has no categories', async () => {
    await expect(listCategoriesForUser(USER_ID)).resolves.toEqual([]);
  });
});

describe('assertCategoryUsable', () => {
  it('accepts a category owned by the user', async () => {
    prisma.category.findUnique.mockResolvedValue({
      id: CATEGORY_ID,
      userId: USER_ID,
    });

    await expect(
      assertCategoryUsable(USER_ID, CATEGORY_ID),
    ).resolves.toBeUndefined();

    expect(prisma.category.findUnique).toHaveBeenCalledWith({
      where: { id: CATEGORY_ID },
      select: { id: true, userId: true },
    });
  });

  it('accepts a system category', async () => {
    prisma.category.findUnique.mockResolvedValue({
      id: CATEGORY_ID,
      userId: null,
    });

    await expect(
      assertCategoryUsable(USER_ID, CATEGORY_ID),
    ).resolves.toBeUndefined();
  });

  it('rejects a category that does not exist', async () => {
    await expect(
      assertCategoryUsable(USER_ID, CATEGORY_ID),
    ).rejects.toMatchObject({
      name: 'ValidationError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Category not found',
    });
  });

  it("rejects another user's category with the same message", async () => {
    prisma.category.findUnique.mockResolvedValue({
      id: CATEGORY_ID,
      userId: OTHER_USER_ID,
    });

    await expect(
      assertCategoryUsable(USER_ID, CATEGORY_ID),
    ).rejects.toMatchObject({
      name: 'ValidationError',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Category not found',
    });
  });
});
