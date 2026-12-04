import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

import ReportStat from './ReportStat.jsx';
import { formatMoney, formatPeriod } from '../../utils/formatters.js';

function formatRate(rate) {
  return rate == null ? '—' : `${rate.toFixed(1)}%`;
}

function Trend({ trend, previous, compare }) {
  if (!compare) {
    return (
      <p className="mt-2 text-xs text-text-tertiary">
        Turn on comparison to see the trend against last month.
      </p>
    );
  }

  if (!trend) {
    return (
      <p className="mt-2 text-xs text-text-tertiary">
        {previous
          ? 'No comparable savings rate for the previous period.'
          : 'No previous period to compare.'}
      </p>
    );
  }

  const Icon =
    trend.direction === 'up'
      ? ArrowUpRight
      : trend.direction === 'down'
        ? ArrowDownRight
        : Minus;
  const tone =
    trend.direction === 'up'
      ? 'text-success'
      : trend.direction === 'down'
        ? 'text-danger'
        : 'text-text-tertiary';

  return (
    <p className={`mt-2 inline-flex items-center gap-1 text-sm ${tone}`}>
      <Icon className="size-4" aria-hidden="true" />
      <span className="font-semibold tabular-nums">
        {Math.abs(trend.delta).toFixed(1)} pts
      </span>
      <span className="font-normal">vs previous period</span>
    </p>
  );
}

/**
 * The savings rate as the page's one genuinely large number.
 *
 * A rate with no income is not zero - it is undefined - so the figure falls
 * back to an em dash and the explanation says why. That is the difference
 * between "you saved nothing" and "there was nothing to save from".
 */
export default function SavingsRatePanel({ data, compare }) {
  const { rate, income, expenses, savings, previous, trend } = data;
  const rateTone =
    rate == null
      ? 'text-text-tertiary'
      : rate >= 0
        ? 'text-success'
        : 'text-danger';

  return (
    <div className="space-y-5">
      <div className="rounded-card border border-border bg-bg-subtle px-5 py-6">
        <p className="text-sm font-medium text-text-secondary">Savings rate</p>
        <p
          className={`mt-1 text-5xl font-bold tracking-tight tabular-nums sm:text-6xl ${rateTone}`}
        >
          {formatRate(rate)}
        </p>
        <Trend trend={trend} previous={previous} compare={compare} />
        {previous && (
          <p className="mt-2 text-xs text-text-tertiary">
            {formatPeriod(previous.period)} · {formatRate(previous.rate)}
          </p>
        )}
        <p className="mt-3 text-xs text-text-tertiary">
          (Income − expenses) ÷ income × 100.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <ReportStat label="Income" value={formatMoney(income)} tone="success" />
        <ReportStat
          label="Expenses"
          value={formatMoney(expenses)}
          tone="danger"
        />
        <ReportStat
          label="Saved"
          value={formatMoney(savings)}
          tone={savings < 0 ? 'danger' : 'success'}
        />
      </div>
    </div>
  );
}
