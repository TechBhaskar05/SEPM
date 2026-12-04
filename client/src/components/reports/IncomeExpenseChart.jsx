import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import TooltipCard from './TooltipCard.jsx';
import { formatMoney, formatPeriod } from '../../utils/formatters.js';
import {
  REPORT_AXIS_TICK,
  REPORT_CURSOR,
  REPORT_EXPENSE_COLOR,
  REPORT_GRID_PROPS,
  REPORT_INCOME_COLOR,
  shortPeriodLabel,
} from '../../utils/reportCharts.js';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const row = payload[0].payload;

  return (
    <TooltipCard title={formatPeriod(row.period)}>
      <p>Income · {formatMoney(row.income)}</p>
      <p>Expenses · {formatMoney(row.expenses)}</p>
      <p>Net · {formatMoney(row.net)}</p>
    </TooltipCard>
  );
}

/**
 * Two grouped bars per period: income and expenses.
 *
 * With comparison off there is one period on the x-axis; with it on, the
 * previous period sits beside the selected one. The colours mean the same
 * thing in both groups, so the comparison is read across the pair, not from a
 * second legend.
 */
export default function IncomeExpenseChart({ current, previous = null }) {
  const data = [
    ...(previous
      ? [
          {
            period: previous.period,
            label: shortPeriodLabel(previous.period),
            income: previous.income,
            expenses: previous.expenses,
            net: previous.net,
          },
        ]
      : []),
    {
      period: current.period,
      label: shortPeriodLabel(current.period),
      income: current.income,
      expenses: current.expenses,
      net: current.net,
    },
  ];

  return (
    <div
      className="h-64 w-full"
      role="img"
      aria-label={`Income and expenses for ${formatPeriod(current.period)}${
        previous ? ' compared with the previous period' : ''
      }`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          barGap={4}
        >
          <CartesianGrid vertical={false} {...REPORT_GRID_PROPS} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={REPORT_AXIS_TICK}
          />
          <YAxis
            width={78}
            tickLine={false}
            axisLine={false}
            tick={REPORT_AXIS_TICK}
            tickFormatter={formatMoney}
          />
          <Tooltip cursor={REPORT_CURSOR} content={<ChartTooltip />} />
          <Bar
            dataKey="income"
            name="Income"
            fill={REPORT_INCOME_COLOR}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill={REPORT_EXPENSE_COLOR}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
