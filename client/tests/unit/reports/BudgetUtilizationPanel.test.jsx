import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BudgetUtilizationPanel from '../../../src/components/reports/BudgetUtilizationPanel.jsx';
import { buildBudgetUtilization } from '../../../../server/src/services/reportMath.js';
import { reportFixture } from '../../fixtures/reports.js';

describe('BudgetUtilizationPanel', () => {
  it('renders the overall bar and one bar per budget', () => {
    const { budgetUtilization } = reportFixture();

    render(<BudgetUtilizationPanel data={budgetUtilization} compare />);

    expect(
      screen.getByRole('progressbar', { name: 'Overall budget utilization' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Food & Dining budget' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Transport budget' }),
    ).toBeInTheDocument();
    expect(screen.getByText('80% used')).toBeInTheDocument();
    expect(screen.getByText('60% used')).toBeInTheDocument();
  });

  it('shows the empty state when the month has no budgets', () => {
    render(
      <BudgetUtilizationPanel
        data={buildBudgetUtilization({ period: '2026-10' })}
        compare
      />,
    );

    expect(screen.getByText('No budgets for this month')).toBeInTheDocument();
  });

  it('marks an overspent budget in the danger tone', () => {
    const data = buildBudgetUtilization({
      period: '2026-10',
      budgets: [
        {
          id: 'b1',
          userId: 'user-1',
          categoryId: 'cat-food',
          period: '2026-10',
          limitAmount: 100000,
          spent: 150000,
          category: { id: 'cat-food', name: 'Food & Dining' },
        },
      ],
    });

    render(<BudgetUtilizationPanel data={data} compare={false} />);

    expect(screen.getByText('₹500.00 over')).toHaveClass('text-danger');
    expect(screen.getByText('150% used')).toBeInTheDocument();
  });
});
