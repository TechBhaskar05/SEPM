import { Wallet } from 'lucide-react';

import ReportStat from './ReportStat.jsx';
import EmptyState from '../common/EmptyState.jsx';
import BudgetProgress from '../budgets/BudgetProgress.jsx';
import { categoryColor } from '../../utils/categoryColors.js';
import { formatMoney } from '../../utils/formatters.js';

/**
 * Budget utilization for the selected month.
 *
 * The per-budget bars are the real BudgetProgress component, not a lookalike,
 * so a budget that is "approaching" on Budgets is the same warning colour here.
 */
export default function BudgetUtilizationPanel({ data, compare }) {
  const { budgets, totalLimit, totalSpent, remainingAmount, previous } = data;

  if (budgets.length === 0) {
    return (
      <EmptyState
        compact
        icon={Wallet}
        title="No budgets for this month"
        description="Set a monthly limit for a category and its utilization will appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ReportStat label="Total budget" value={formatMoney(totalLimit)} />
        <ReportStat
          label="Spent"
          value={formatMoney(totalSpent)}
          tone={data.thresholdLevel === 'exceeded' ? 'danger' : 'neutral'}
          hint={
            compare && previous
              ? `${previous.utilizationPercent}% used last period`
              : undefined
          }
        />
        <ReportStat
          label="Remaining"
          value={formatMoney(remainingAmount)}
          tone={remainingAmount === 0 ? 'danger' : 'success'}
        />
      </div>

      <div className="rounded-control border border-border bg-bg-subtle p-4">
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-text">Overall utilization</span>
          <span className="font-semibold tabular-nums text-text">
            {data.utilizationPercent}%
          </span>
        </div>
        <BudgetProgress
          utilization={data.utilization}
          thresholdLevel={data.thresholdLevel}
          label="Overall budget utilization"
        />
        <p className="mt-2 text-xs text-text-tertiary">
          {formatMoney(totalSpent)} of {formatMoney(totalLimit)} used
        </p>
      </div>

      <ul className="divide-y divide-border">
        {budgets.map((budget) => {
          const name = budget.category?.name ?? 'Uncategorised';
          const over = budget.spent - budget.limitAmount;

          return (
            <li key={budget.id} className="py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryColor(name) }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-medium text-text">
                    {name}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums text-text">
                  {formatMoney(budget.spent)}
                  <span className="text-text-tertiary">
                    {' '}
                    / {formatMoney(budget.limitAmount)}
                  </span>
                </span>
              </div>

              <div className="mt-2">
                <BudgetProgress
                  utilization={budget.utilization}
                  thresholdLevel={budget.thresholdLevel}
                  label={`${name} budget`}
                />
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-text-tertiary">
                  {budget.utilizationPercent}% used
                </span>
                <span
                  className={
                    over > 0
                      ? 'font-semibold text-danger'
                      : 'text-text-tertiary'
                  }
                >
                  {over > 0
                    ? `${formatMoney(over)} over`
                    : `${formatMoney(budget.remainingAmount)} left`}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
