import { PieChart } from 'lucide-react';

import CategorySpendingChart from './CategorySpendingChart.jsx';
import ReportStat from './ReportStat.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { categoryColor } from '../../utils/categoryColors.js';
import { formatMoney } from '../../utils/formatters.js';

function ChangeLabel({ entry, compare }) {
  if (!compare) return null;

  if (entry.previousAmount === 0 && entry.amount > 0) {
    return <span className="text-xs font-medium text-warning">New</span>;
  }

  if (entry.changePercent == null) return null;

  const increased = entry.changePercent > 0;
  const decreased = entry.changePercent < 0;

  return (
    <span
      className={`text-xs font-medium ${
        increased
          ? 'text-danger'
          : decreased
            ? 'text-success'
            : 'text-text-tertiary'
      }`}
    >
      {entry.changePercent > 0 ? '+' : ''}
      {entry.changePercent}%
    </span>
  );
}

/**
 * Category-wise spending, dominated by the horizontal bar chart.
 *
 * The list below repeats the amounts in a denser form because a chart alone is
 * a poor place to read exact figures or percentages. Both views use the same
 * category colour mapping.
 */
export default function CategorySpendingPanel({ data, compare }) {
  const { categories, totalExpenses, previousTotalExpenses } = data;
  const top = categories[0];

  if (categories.length === 0) {
    return (
      <EmptyState
        compact
        icon={PieChart}
        title="No spending this month"
        description="Once you log an expense, its category will appear here."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ReportStat label="Total spent" value={formatMoney(totalExpenses)} />
        <ReportStat
          label={compare ? 'Previous period' : 'Categories'}
          value={
            compare
              ? formatMoney(previousTotalExpenses ?? 0)
              : categories.length
          }
          hint={
            compare && previousTotalExpenses > 0
              ? `${Math.round((totalExpenses / previousTotalExpenses) * 100)}% of last period`
              : undefined
          }
        />
        <ReportStat
          label="Largest category"
          value={top?.categoryName ?? '—'}
          hint={top ? formatMoney(top.amount) : undefined}
        />
      </div>

      <CategorySpendingChart categories={categories} compare={compare} />

      <ul className="max-h-72 divide-y divide-border overflow-y-auto pr-1">
        {categories.map((entry) => (
          <li
            key={entry.categoryId ?? 'uncategorised'}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: categoryColor(entry.categoryName) }}
                aria-hidden="true"
              />
              <span className="truncate text-sm text-text-secondary">
                {entry.categoryName}
              </span>
            </span>
            <span className="flex shrink-0 items-baseline gap-2 text-sm tabular-nums text-text">
              {formatMoney(entry.amount)}
              <span className="text-xs text-text-tertiary">
                {entry.percentage}%
              </span>
              <ChangeLabel entry={entry} compare={compare} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
