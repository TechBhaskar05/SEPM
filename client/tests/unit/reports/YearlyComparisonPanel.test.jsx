import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import YearlyComparisonPanel from '../../../src/components/reports/YearlyComparisonPanel.jsx';
import { buildYearlyComparison } from '../../../../server/src/services/reportMath.js';
import { reportFixture } from '../../fixtures/reports.js';

describe('YearlyComparisonPanel', () => {
  it('shows the year totals and chart', () => {
    const { yearlyComparison } = reportFixture();

    render(<YearlyComparisonPanel data={yearlyComparison} />);

    expect(
      screen.getByRole('img', {
        name: 'Income and expenses for each month of 2026',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('₹17,000.00').length).toBeGreaterThan(0);
  });

  it('shows the empty state for a year with no activity', () => {
    render(<YearlyComparisonPanel data={buildYearlyComparison([], 2026)} />);

    expect(screen.getByText('No activity in 2026')).toBeInTheDocument();
  });
});
