import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ToastViewport from '../../src/components/common/ToastViewport.jsx';
import { PageHeaderContext } from '../../src/components/layout/pageHeaderContext.js';
import RulesPage from '../../src/pages/RulesPage.jsx';
import { toast } from '../../src/store/toastStore.js';
import { evaluate } from '../../../server/src/services/ruleEngineService.js';

vi.mock('../../src/services/ruleService.js', () => ({
  listRules: vi.fn(),
  createRule: vi.fn(),
  updateRule: vi.fn(),
  deleteRule: vi.fn(),
  reorderRules: vi.fn(),
}));

vi.mock('../../src/services/categoryService.js', () => ({
  listCategories: vi.fn(),
}));

const { listRules, createRule, updateRule, deleteRule, reorderRules } =
  await import('../../src/services/ruleService.js');
const { listCategories } =
  await import('../../src/services/categoryService.js');

const FOOD = { id: 'cat-food', name: 'Food & Dining', system: true };
const TRAVEL = { id: 'cat-travel', name: 'Transport', system: true };
const SHOPPING = { id: 'cat-shopping', name: 'Shopping', system: true };

function ruleFixture(overrides = {}) {
  return {
    id: 'rule-1',
    userId: 'user-1',
    priority: 0,
    conditionType: 'description_contains',
    conditionValue: 'Swiggy',
    actionCategoryId: FOOD.id,
    actionCategory: FOOD,
    isActive: true,
    ...overrides,
  };
}

const RULE_SWIGGY = ruleFixture();
const RULE_BIG_SPEND = ruleFixture({
  id: 'rule-2',
  priority: 1,
  conditionType: 'amount_greater_than',
  conditionValue: '100000',
  actionCategoryId: TRAVEL.id,
  actionCategory: TRAVEL,
});

async function renderPage() {
  const setAction = vi.fn();

  let view;
  await act(async () => {
    view = render(
      <PageHeaderContext.Provider value={{ setAction }}>
        <RulesPage />
        <ToastViewport />
      </PageHeaderContext.Provider>,
    );
  });

  return { ...view, setAction };
}

const latestAction = (setAction) => setAction.mock.calls.at(-1)[0];

function ruleOrder() {
  return screen.getAllByRole('listitem').map((row) => row.dataset.ruleId);
}

function makeDataTransfer() {
  const store = new Map();
  return {
    effectAllowed: '',
    dropEffect: '',
    setData: (type, value) => store.set(type, value),
    getData: (type) => store.get(type) ?? '',
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  toast.clear();
  listCategories.mockResolvedValue([FOOD, TRAVEL, SHOPPING]);
  listRules.mockResolvedValue([]);
});

describe('RulesPage — empty state', () => {
  it('explains the concept and prompts for the first rule', async () => {
    await renderPage();

    expect(screen.getByText('No rules yet')).toBeInTheDocument();
    expect(
      screen.getByText(/always mark Swiggy orders as Food/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Create your first rule' }),
    ).toBeInTheDocument();
  });

  it('publishes a "New Rule" action next to the page title', async () => {
    const { setAction } = await renderPage();

    expect(latestAction(setAction)).toMatchObject({ label: 'New Rule' });
    expect(latestAction(setAction).onClick).toEqual(expect.any(Function));
  });
});

describe('RulesPage — the ordered list', () => {
  it('renders rules in priority order with numbered, plain-language rows', async () => {
    listRules.mockResolvedValue([RULE_SWIGGY, RULE_BIG_SPEND]);
    await renderPage();

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.dataset.ruleId)).toEqual(['rule-1', 'rule-2']);

    expect(rows[0]).toHaveTextContent(
      'If description contains "Swiggy" categorize as Food & Dining',
    );
    expect(within(rows[0]).getByText('1')).toBeInTheDocument();

    expect(rows[1]).toHaveTextContent(
      /If amount is greater than ₹1,000\.00 categorize as Transport/,
    );
    expect(within(rows[1]).getByText('2')).toBeInTheDocument();
  });

  it('shows inactive rules dimmed but still listed', async () => {
    listRules.mockResolvedValue([
      ruleFixture({ isActive: false }),
      RULE_BIG_SPEND,
    ]);
    await renderPage();

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveClass('opacity-60');
    expect(rows[1]).not.toHaveClass('opacity-60');
    expect(rows[0]).toHaveTextContent('description contains "Swiggy"');
    expect(screen.getAllByRole('switch')[0]).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });
});

describe('RulesPage — reordering', () => {
  it('updates the order optimistically and sends the new id order', async () => {
    listRules.mockResolvedValue([RULE_SWIGGY, RULE_BIG_SPEND]);
    reorderRules.mockResolvedValue([
      { ...RULE_BIG_SPEND, priority: 0 },
      { ...RULE_SWIGGY, priority: 1 },
    ]);

    await renderPage();
    const [first, second] = screen.getAllByRole('listitem');
    const dataTransfer = makeDataTransfer();

    fireEvent.dragStart(first, { dataTransfer });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });

    await waitFor(() =>
      expect(reorderRules).toHaveBeenCalledWith(['rule-2', 'rule-1']),
    );
    expect(ruleOrder()).toEqual(['rule-2', 'rule-1']);
  });

  it('rolls back and toasts when the server rejects the new order', async () => {
    listRules.mockResolvedValue([RULE_SWIGGY, RULE_BIG_SPEND]);
    reorderRules.mockRejectedValue(new Error('Order could not be saved'));

    await renderPage();
    const [first, second] = screen.getAllByRole('listitem');
    const dataTransfer = makeDataTransfer();

    fireEvent.dragStart(first, { dataTransfer });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });

    expect(
      await screen.findByText('Could not save the new rule order'),
    ).toBeInTheDocument();
    await waitFor(() => expect(ruleOrder()).toEqual(['rule-1', 'rule-2']));
  });

  it('supports keyboard reordering from the drag handle', async () => {
    listRules.mockResolvedValue([RULE_SWIGGY, RULE_BIG_SPEND]);
    reorderRules.mockResolvedValue([
      { ...RULE_BIG_SPEND, priority: 0 },
      { ...RULE_SWIGGY, priority: 1 },
    ]);

    await renderPage();
    const handle = screen.getByRole('button', { name: 'Reorder rule 1' });

    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    await waitFor(() =>
      expect(reorderRules).toHaveBeenCalledWith(['rule-2', 'rule-1']),
    );
  });
});

describe('RulesPage — verification with overlapping rules', () => {
  const RULE_FOOD = ruleFixture({
    id: 'rule-1',
    priority: 0,
    conditionType: 'description_contains',
    conditionValue: 'Swiggy',
    actionCategoryId: FOOD.id,
    actionCategory: FOOD,
  });
  const RULE_SHOPPING = ruleFixture({
    id: 'rule-2',
    priority: 1,
    conditionType: 'description_contains',
    conditionValue: 'swiggy',
    actionCategoryId: SHOPPING.id,
    actionCategory: SHOPPING,
  });
  const RULE_TRAVEL = ruleFixture({
    id: 'rule-3',
    priority: 2,
    conditionType: 'amount_greater_than',
    conditionValue: '10000',
    actionCategoryId: TRAVEL.id,
    actionCategory: TRAVEL,
  });

  const RULES = [RULE_FOOD, RULE_SHOPPING, RULE_TRAVEL];
  const BY_ID = new Map(RULES.map((rule) => [rule.id, rule]));
  const TRANSACTION = { description: 'Swiggy order', amount: 50000 };

  it('categorizes a new transaction by the displayed order after a drag', async () => {
    listRules.mockResolvedValue(RULES);
    reorderRules.mockResolvedValue([
      { ...RULE_TRAVEL, priority: 0 },
      { ...RULE_FOOD, priority: 1 },
      { ...RULE_SHOPPING, priority: 2 },
    ]);

    await renderPage();
    const rows = screen.getAllByRole('listitem');

    // All three rules match this transaction; the first one wins.
    expect(evaluate(TRANSACTION, RULES)).toBe(FOOD.id);

    const dataTransfer = makeDataTransfer();
    fireEvent.dragStart(rows[2], { dataTransfer });
    fireEvent.dragOver(rows[0], { dataTransfer });
    fireEvent.drop(rows[0], { dataTransfer });

    await waitFor(() =>
      expect(reorderRules).toHaveBeenCalledWith(['rule-3', 'rule-1', 'rule-2']),
    );
    expect(ruleOrder()).toEqual(['rule-3', 'rule-1', 'rule-2']);

    const displayedRules = ruleOrder().map((id, index) => ({
      ...BY_ID.get(id),
      priority: index,
    }));

    // The same overlapping transaction now resolves to the new first rule.
    expect(evaluate(TRANSACTION, displayedRules)).toBe(TRAVEL.id);
  });

  it('shows the optimistic order immediately, then visibly rolls back on failure', async () => {
    let rejectReorder;
    listRules.mockResolvedValue(RULES);
    reorderRules.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectReorder = reject;
      }),
    );

    await renderPage();
    const [first, second] = screen.getAllByRole('listitem');
    const dataTransfer = makeDataTransfer();

    fireEvent.dragStart(first, { dataTransfer });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });

    // Before the save settles, the UI has already moved the row.
    expect(ruleOrder()).toEqual(['rule-2', 'rule-1', 'rule-3']);

    await act(async () => {
      rejectReorder(new Error('Save failed'));
      await Promise.resolve();
    });

    expect(
      await screen.findByText('Could not save the new rule order'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(ruleOrder()).toEqual(['rule-1', 'rule-2', 'rule-3']),
    );
  });
});

describe('RulesPage — toggling and deleting', () => {
  it('toggles a rule active state optimistically', async () => {
    listRules.mockResolvedValue([RULE_SWIGGY]);
    updateRule.mockResolvedValue({ ...RULE_SWIGGY, isActive: false });

    await renderPage();
    const toggle = screen.getByRole('switch', { name: 'Toggle rule 1' });

    await userEvent.setup().click(toggle);

    expect(updateRule).toHaveBeenCalledWith('rule-1', { isActive: false });
    await waitFor(() =>
      expect(toggle).toHaveAttribute('aria-checked', 'false'),
    );
  });

  it('confirms, deletes, and refreshes the list', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    listRules.mockResolvedValue([RULE_SWIGGY]);
    deleteRule.mockResolvedValue(undefined);

    await renderPage();
    await screen.findByText('Food & Dining');

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Delete rule 1' }));

    expect(confirmSpy).toHaveBeenCalledWith('Delete the rule for "Swiggy"?');
    expect(deleteRule).toHaveBeenCalledWith('rule-1');
    expect(await screen.findByText('Rule deleted')).toBeInTheDocument();
    expect(listRules).toHaveBeenCalledTimes(2);

    confirmSpy.mockRestore();
  });
});

describe('RulesPage — the create form', () => {
  it('converts an amount condition from rupees to integer paise', async () => {
    const user = userEvent.setup();
    createRule.mockResolvedValue(
      ruleFixture({
        id: 'rule-new',
        conditionType: 'amount_greater_than',
        conditionValue: '150050',
        actionCategoryId: TRAVEL.id,
        actionCategory: TRAVEL,
      }),
    );

    const { setAction } = await renderPage();

    await act(async () => {
      latestAction(setAction).onClick();
    });

    expect(
      screen.getByRole('dialog', { name: 'New rule' }),
    ).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Condition'),
      'amount_greater_than',
    );
    await user.type(screen.getByLabelText('Value'), '1500.50');
    await user.selectOptions(screen.getByLabelText('Categorize as'), TRAVEL.id);
    await user.click(screen.getByRole('button', { name: 'Create rule' }));

    await waitFor(() =>
      expect(createRule).toHaveBeenCalledWith({
        conditionType: 'amount_greater_than',
        conditionValue: '150050',
        actionCategoryId: TRAVEL.id,
      }),
    );
  });
});
