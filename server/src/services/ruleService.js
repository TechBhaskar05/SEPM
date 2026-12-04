import prisma from '../lib/prismaClient.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';
import { assertCategoryUsable } from './categoryService.js';

const ACTION_CATEGORY_SELECT = { select: { id: true, name: true } };

export async function createRule(userId, data) {
  await assertCategoryUsable(userId, data.actionCategoryId);

  let { priority } = data;

  if (priority === undefined) {
    const last = await prisma.financialRule.findFirst({
      where: { userId },
      orderBy: { priority: 'desc' },
      select: { priority: true },
    });
    priority = last ? last.priority + 1 : 0;
  }

  return prisma.financialRule.create({
    data: {
      userId,
      priority,
      conditionType: data.conditionType,
      conditionValue: data.conditionValue,
      actionCategoryId: data.actionCategoryId,
      isActive: data.isActive ?? true,
    },
    include: { actionCategory: ACTION_CATEGORY_SELECT },
  });
}

export async function getRulesForUser(userId) {
  return prisma.financialRule.findMany({
    where: { userId },
    orderBy: [{ priority: 'asc' }, { id: 'asc' }],
    include: { actionCategory: ACTION_CATEGORY_SELECT },
  });
}

export async function getRule(userId, id) {
  const rule = await prisma.financialRule.findFirst({
    where: { id, userId },
    include: { actionCategory: ACTION_CATEGORY_SELECT },
  });

  if (!rule) throw new NotFoundError('Rule not found');

  return rule;
}

export async function updateRule(userId, id, data) {
  const existing = await prisma.financialRule.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError('Rule not found');

  if (data.actionCategoryId !== undefined) {
    await assertCategoryUsable(userId, data.actionCategoryId);
  }

  return prisma.financialRule.update({
    where: { id },
    data: {
      ...(data.priority !== undefined ? { priority: data.priority } : {}),
      ...(data.conditionType !== undefined
        ? { conditionType: data.conditionType }
        : {}),
      ...(data.conditionValue !== undefined
        ? { conditionValue: data.conditionValue }
        : {}),
      ...(data.actionCategoryId !== undefined
        ? { actionCategoryId: data.actionCategoryId }
        : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
    include: { actionCategory: ACTION_CATEGORY_SELECT },
  });
}

export async function deleteRule(userId, id) {
  const existing = await prisma.financialRule.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw new NotFoundError('Rule not found');

  await prisma.financialRule.delete({ where: { id } });
}

export async function reorderRules(userId, ruleIds) {
  if (new Set(ruleIds).size !== ruleIds.length) {
    throw new ValidationError('Rule ids must be unique');
  }

  const owned = await prisma.financialRule.findMany({
    where: { userId, id: { in: ruleIds } },
    select: { id: true },
  });

  if (owned.length !== ruleIds.length) {
    throw new ValidationError('One or more rules do not exist');
  }

  await prisma.$transaction(
    ruleIds.map((id, index) =>
      prisma.financialRule.update({
        where: { id },
        data: { priority: index },
      }),
    ),
  );

  return getRulesForUser(userId);
}
