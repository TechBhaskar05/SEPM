import IncomeExpenseChart from './IncomeExpenseChart.jsx';
import ReportStat from './ReportStat.jsx';
import { formatMoney, formatPeriod } from '../../utils/formatters.js';
import {
  REPORT_EXPENSE_COLOR,
  REPORT_INCOME_COLOR,
  signedMoney,
} from '../../utils/reportCharts.js';

function changeHint(change, previous, value, label) {
  if (!change || !previous) return undefined;
  return `${signedMoney(change[value])} vs ${label ?? formatPeriod(previous.period)}`;
}

/**
 * Selected-month income and expenses, with last month alongside when the
 * comparison toggle is on.
 *
 * The three figures answer the obvious follow-up questions (what came in, what
 * went out, what was left) before the chart asks the user to decode a pair of
 * bars.
 */
export default function IncomeExpensePanel({ data }) {
  const { current, previous, change } = data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ReportStat
          label="Income"
          value={formatMoney(current.income)}
          tone="success"
          hint={changeHint(change, previous, 'income')}
        />
        <ReportStat
          label="Expenses"
          value={formatMoney(current.expenses)}
          tone="danger"
          hint={changeHint(change, previous, 'expenses')}
        />
        <ReportStat
          label="Net"
          value={formatMoney(current.net)}
          tone={current.net < 0 ? 'danger' : 'success'}
          hint={changeHint(change, previous, 'net')}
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
        {previous && (
          <span>
            {formatPeriod(previous.period)} is shown beside{' '}
            {formatPeriod(current.period)}.
          </span>
        )}
      </div>

      <IncomeExpenseChart current={current} previous={previous} />
    </div>
  );
}
