import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import CategorySpendingPanel from '../../../src/components/reports/CategorySpendingPanel.jsx';
import { buildCategorySpending } from '../../../../server/src/services/reportMath.js';

describe('CategorySpendingPanel', () => {
  it('lists category amounts, shares and changes', () => {
    const categorySpending = buildCategorySpending({
      period: '2026-10',
      previousPeriod: '2026-09',
      categories: [{ id: 'cat-food', name: 'Food & Dining' }],
      totalExpenses: 350000,
      previousTotalExpenses: 300000,
      rows: [
        { categoryId: 'cat-food', _sum: { amount: 250000 } },
        { categoryId: null, _sum: { amount: 100000 } },
      ],
      previousRows: [{ categoryId: 'cat-food', _sum: { amount: 300000 } }],
    });

    render(<CategorySpendingPanel data={categorySpending} compare />);

    expect(screen.getAllByText('₹2,500.00').length).toBeGreaterThan(0);
    expect(screen.getByText('71.43%')).toBeInTheDocument();
    expect(screen.getByText('-16.67%')).toHaveClass('text-success');
    expect(screen.getByText('New')).toHaveClass('text-warning');
  });

  it('shows the empty state when nothing was spent', () => {
    render(
      <CategorySpendingPanel
        data={buildCategorySpending({
          period: '2026-10',
          rows: [],
          categories: [],
          totalExpenses: 0,
        })}
        compare={false}
      />,
    );

    expect(screen.getByText('No spending this month')).toBeInTheDocument();
  });
});
