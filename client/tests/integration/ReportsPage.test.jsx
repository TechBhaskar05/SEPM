import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ReportsPage from '../../src/pages/ReportsPage.jsx';

vi.mock('../../src/services/categoryService.js', () => ({
  listCategories: vi.fn(),
}));

vi.mock('../../src/services/reportService.js', () => ({
  getCategoryForecast: vi.fn(),
}));

vi.mock('../../src/components/reports/ForecastChart.jsx', () => ({
  default: ({ categoryName }) => (
    <div data-testid="forecast-chart">{categoryName}</div>
  ),
}));

const { listCategories } =
  await import('../../src/services/categoryService.js');
const { getCategoryForecast } =
  await import('../../src/services/reportService.js');

const FOOD = { id: 'cat-food', name: 'Food & Dining' };
const TRANSPORT = { id: 'cat-transport', name: 'Transport' };

function report(category, overrides = {}) {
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
  listCategories.mockReset();
  getCategoryForecast.mockReset();
  listCategories.mockResolvedValue([FOOD, TRANSPORT]);
  getCategoryForecast.mockImplementation(({ categoryId }) =>
    Promise.resolve(report(categoryId === FOOD.id ? FOOD : TRANSPORT)),
  );
});

describe('ReportsPage — anomaly explanation', () => {
  it('shows the warning banner with the AI label and explanation', async () => {
    render(<ReportsPage />);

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
  });

  it('renders no banner when the AI explanation is unavailable', async () => {
    getCategoryForecast.mockResolvedValue(
      report(FOOD, {
        anomaly: {
          detected: true,
          currentSpend: 60000,
          historicalAverage: 10000,
          explanation: null,
        },
      }),
    );

    render(<ReportsPage />);

    expect(await screen.findByTestId('forecast-chart')).toBeInTheDocument();
    expect(screen.queryByText('Spending anomaly')).not.toBeInTheDocument();
    expect(screen.queryByText('AI-generated')).not.toBeInTheDocument();
  });

  it('dismisses per anomaly and shows a new anomaly in the same session', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);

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
