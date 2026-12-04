import { CalendarRange } from 'lucide-react';

import ReportStat from './ReportStat.jsx';
import YearlyComparisonChart from './YearlyComparisonChart.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { formatMoney } from '../../utils/formatters.js';
import {
  REPORT_EXPENSE_COLOR,
  REPORT_INCOME_COLOR,
} from '../../utils/reportCharts.js';

/**
 * Twelve-month income/expense comparison.
 *
 * The empty state is decided on totals rather than `months.length`, because
 * the service always returns twelve zero-filled months for an empty year.
 */
export default function YearlyComparisonPanel({ data }) {
  const { year, months, totalIncome, totalExpenses, net } = data;

  if (totalIncome === 0 && totalExpenses === 0) {
    return (
      <EmptyState
        compact
        icon={CalendarRange}
        title={`No activity in ${year}`}
        description="Transactions from this year will appear here as monthly bars."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ReportStat
          label="Income"
          value={formatMoney(totalIncome)}
          tone="success"
        />
        <ReportStat
          label="Expenses"
          value={formatMoney(totalExpenses)}
          tone="danger"
        />
        <ReportStat
          label="Net"
          value={formatMoney(net)}
          tone={net < 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: REPORT_INCOME_COLOR }}
            aria-hidden="true"
          />
          Income
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: REPORT_EXPENSE_COLOR }}
            aria-hidden="true"
          />
          Expenses
        </span>
      </div>

      <YearlyComparisonChart year={year} months={months} />
    </div>
  );
}
