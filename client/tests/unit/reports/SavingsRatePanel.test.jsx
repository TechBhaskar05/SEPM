import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import SavingsRatePanel from '../../../src/components/reports/SavingsRatePanel.jsx';
import { reportFixture } from '../../fixtures/reports.js';

describe('SavingsRatePanel', () => {
  it('shows the large rate and an upward trend', () => {
    const { savingsRate } = reportFixture();

    render(<SavingsRatePanel data={savingsRate} compare />);

    expect(screen.getByText('61.1%')).toBeInTheDocument();
    expect(screen.getByText('11.1 pts')).toBeInTheDocument();
    expect(screen.getByText('vs previous period')).toBeInTheDocument();
  });

  it('shows an em dash instead of NaN when there is no income', () => {
    const { savingsRate } = reportFixture({
      currentIncome: 0,
      currentExpenses: 60000,
    });

    render(<SavingsRatePanel data={savingsRate} compare />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
    expect(
      screen.getByText('No comparable savings rate for the previous period.'),
    ).toBeInTheDocument();
  });

  it('renders a negative rate in the danger tone', () => {
    const { savingsRate } = reportFixture({
      currentIncome: 50000,
      currentExpenses: 60000,
    });

    render(<SavingsRatePanel data={savingsRate} compare />);

    expect(screen.getByText('-20.0%')).toHaveClass('text-danger');
  });

  it('hides the trend prompt when comparison is off', () => {
    const { savingsRate } = reportFixture({ compare: false });

    render(<SavingsRatePanel data={savingsRate} compare={false} />);

    expect(
      screen.getByText(
        'Turn on comparison to see the trend against last month.',
      ),
    ).toBeInTheDocument();
  });
});
