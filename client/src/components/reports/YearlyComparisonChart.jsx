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
 * Twelve months of income and expenses, using the same colours and grid as the
 * selected-month income/expense chart. Reading the year is the same visual
 * grammar as reading one month.
 */
export default function YearlyComparisonChart({ year, months }) {
  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label={`Income and expenses for each month of ${year}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={months}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          barGap={2}
        >
          <CartesianGrid vertical={false} {...REPORT_GRID_PROPS} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={REPORT_AXIS_TICK}
            interval="preserveStartEnd"
            minTickGap={8}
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
