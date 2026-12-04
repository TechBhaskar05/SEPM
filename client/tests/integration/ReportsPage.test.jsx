import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ReportsPage from '../../src/pages/ReportsPage.jsx';
import { reportFixture } from '../fixtures/reports.js';

vi.mock('../../src/services/categoryService.js', () => ({
  listCategories: vi.fn(),
}));

vi.mock('../../src/services/reportService.js', () => ({
  getCategoryForecast: vi.fn(),
  getReports: vi.fn(),
}));

vi.mock('../../src/components/reports/IncomeExpenseChart.jsx', () => ({
  default: ({ current, previous }) => (
    <div data-testid="income-chart">
      {current.period} · {previous ? 'comparing' : 'single'}
    </div>
  ),
}));

vi.mock('../../src/components/reports/CategorySpendingChart.jsx', () => ({
  default: ({ categories }) => (
    <div data-testid="category-chart">{categories.length} categories</div>
  ),
}));

vi.mock('../../src/components/reports/YearlyComparisonChart.jsx', () => ({
  default: ({ year }) => <div data-testid="yearly-chart">{year}</div>,
}));

vi.mock('../../src/components/reports/ForecastChart.jsx', () => ({
  default: ({ categoryName }) => (
    <div data-testid="forecast-chart">{categoryName}</div>
  ),
}));

const { listCategories } =
  await import('../../src/services/categoryService.js');
const { getCategoryForecast, getReports } =
  await import('../../src/services/reportService.js');

const FOOD = { id: 'cat-food', name: 'Food & Dining' };
const TRANSPORT = { id: 'cat-transport', name: 'Transport' };

function forecast(category, overrides = {}) {
  return {
    category,
    period: '2026-10',
    history: [
      { period: '2026-08', amount: 10000 },
      { period: '2026-09', amount: 10000 },
      { period: '2026-10', amount: 60000 },
    ],
    forecast: {
      period: '2026-11',
      amount: 20000,
      method: 'moving_average',
      window: 3,
    },
    anomaly: {
      detected: true,
      currentSpend: 60000,
      historicalAverage: 10000,
      explanation: `${category.name} spending was six times the usual.`,
    },
    ...overrides,
  };
}

beforeEach(() => {
  sessionStorage.clear();
  listCategories.mockReset();
  getCategoryForecast.mockReset();
  getReports.mockReset();

  listCategories.mockResolvedValue([FOOD, TRANSPORT]);
  getCategoryForecast.mockImplementation(({ categoryId }) =>
    Promise.resolve(forecast(categoryId === FOOD.id ? FOOD : TRANSPORT)),
  );
  getReports.mockImplementation(({ period, compare }) =>
    Promise.resolve(reportFixture({ period, compare })),
  );
});

async function waitForReport() {
  expect(await screen.findByTestId('income-chart')).toBeInTheDocument();
}

describe('ReportsPage — filters', () => {
  it('shows the month picker, comparison switch and default report', async () => {
    render(<ReportsPage />);

    await waitForReport();

    expect(screen.getByLabelText('Month')).toBeInTheDocument();
    expect(
      screen.getByRole('switch', { name: 'Compare to previous period' }),
    ).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('₹9,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹3,500.00')).toBeInTheDocument();
    expect(screen.getByText('₹5,500.00')).toBeInTheDocument();
  });

  it('refetches when the month changes', async () => {
    render(<ReportsPage />);
    await waitForReport();

    fireEvent.change(screen.getByLabelText('Month'), {
      target: { value: '2026-03' },
    });

    await waitFor(() =>
      expect(getReports).toHaveBeenLastCalledWith({
        period: '2026-03',
        compare: true,
      }),
    );
    expect(
      await screen.findByText(
        'Income and spending for March 2026, compared with February 2026.',
      ),
    ).toBeInTheDocument();
  });

  it('turns the previous-period comparison off and refetches', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    await user.click(
      screen.getByRole('switch', { name: 'Compare to previous period' }),
    );

    await waitFor(() =>
      expect(getReports).toHaveBeenLastCalledWith({
        period: expect.any(String),
        compare: false,
      }),
    );
    expect(await screen.findByTestId('income-chart')).toHaveTextContent(
      'single',
    );
    expect(
      screen.getByRole('switch', { name: 'Compare to previous period' }),
    ).toHaveAttribute('aria-checked', 'false');
  });
});

describe('ReportsPage — tabs', () => {
  it('renders every report type inside one tab panel', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    expect(
      screen.getByRole('heading', { name: 'Income vs Expense' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Category Spending' }));
    expect(
      screen.getByRole('heading', { name: 'Category Spending' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('category-chart')).toHaveTextContent(
      '2 categories',
    );
    expect(screen.getAllByText('Food & Dining').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('tab', { name: 'Savings Rate' }));
    expect(
      screen.getByRole('heading', { name: 'Savings Rate' }),
    ).toBeInTheDocument();
    expect(screen.getByText('61.1%')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Budget Utilization' }));
    expect(
      screen.getByRole('heading', { name: 'Budget Utilization' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Overall utilization')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Overall budget utilization' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Yearly Comparison' }));
    expect(
      screen.getByRole('heading', { name: 'Yearly Comparison' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('yearly-chart')).toHaveTextContent('2026');
  });

  it('supports arrow-key movement between tabs', async () => {
    render(<ReportsPage />);
    await waitForReport();

    const incomeTab = screen.getByRole('tab', { name: 'Income vs Expense' });
    incomeTab.focus();
    fireEvent.keyDown(incomeTab, { key: 'ArrowRight' });

    expect(
      screen.getByRole('heading', { name: 'Category Spending' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: 'Category Spending' }),
    ).toHaveFocus();
  });
});

describe('ReportsPage — loading and failure', () => {
  it('shows report skeletons while the aggregate payload is in flight', () => {
    getReports.mockReturnValue(new Promise(() => {}));

    render(<ReportsPage />);

    expect(screen.getByText('Loading reports')).toBeInTheDocument();
    expect(screen.queryByTestId('income-chart')).not.toBeInTheDocument();
  });

  it('shows the error and retries the fetch', async () => {
    getReports
      .mockRejectedValueOnce(new Error('Reports unavailable'))
      .mockResolvedValueOnce(reportFixture());

    render(<ReportsPage />);

    expect(await screen.findByText('Reports unavailable')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByTestId('income-chart')).toBeInTheDocument();
    expect(getReports).toHaveBeenCalledTimes(2);
  });
});

describe('ReportsPage — forecast tab and anomaly explanation', () => {
  it('shows the warning banner with the AI label and explanation', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    await user.click(screen.getByRole('tab', { name: 'Forecast' }));

    expect(await screen.findByTestId('forecast-chart')).toHaveTextContent(
      'Food & Dining',
    );
    expect(
      screen.getByText('Spending anomaly · Food & Dining'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Food & Dining spending was six times the usual.'),
    ).toBeInTheDocument();
    expect(screen.getByText('AI-generated')).toBeInTheDocument();
    expect(getCategoryForecast).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: FOOD.id,
        period: expect.any(String),
      }),
    );
  });

  it('refetches the forecast when the month filter changes', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    await user.click(screen.getByRole('tab', { name: 'Forecast' }));
    await screen.findByTestId('forecast-chart');

    fireEvent.change(screen.getByLabelText('Month'), {
      target: { value: '2026-03' },
    });

    await waitFor(() =>
      expect(getCategoryForecast).toHaveBeenLastCalledWith({
        categoryId: FOOD.id,
        period: '2026-03',
      }),
    );
  });

  it('renders no banner when the AI explanation is unavailable', async () => {
    getCategoryForecast.mockResolvedValue(
      forecast(FOOD, {
        anomaly: {
          detected: true,
          currentSpend: 60000,
          historicalAverage: 10000,
          explanation: null,
        },
      }),
    );

    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    await user.click(screen.getByRole('tab', { name: 'Forecast' }));

    expect(await screen.findByTestId('forecast-chart')).toBeInTheDocument();
    expect(screen.queryByText('Spending anomaly')).not.toBeInTheDocument();
    expect(screen.queryByText('AI-generated')).not.toBeInTheDocument();
  });

  it('dismisses per anomaly and shows a new anomaly in the same session', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);
    await waitForReport();

    await user.click(screen.getByRole('tab', { name: 'Forecast' }));

    expect(
      await screen.findByText(
        'Food & Dining spending was six times the usual.',
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Dismiss anomaly explanation',
      }),
    );

    expect(
      screen.queryByText('Food & Dining spending was six times the usual.'),
    ).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Category'), TRANSPORT.id);

    await waitFor(() =>
      expect(
        screen.getByText('Transport spending was six times the usual.'),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText('AI-generated')).toBeInTheDocument();
  });
});
