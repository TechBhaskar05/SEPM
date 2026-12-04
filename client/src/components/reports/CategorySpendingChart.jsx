import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import TooltipCard from './TooltipCard.jsx';
import { categoryColor } from '../../utils/categoryColors.js';
import { formatMoney } from '../../utils/formatters.js';
import {
  REPORT_AXIS_TICK,
  REPORT_CURSOR,
  REPORT_GRID_PROPS,
  REPORT_PREVIOUS_COLOR,
  truncateLabel,
} from '../../utils/reportCharts.js';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const row = payload[0].payload;

  return (
    <TooltipCard title={row.categoryName}>
      <p>
        This period · {formatMoney(row.amount)} · {row.percentage}%
      </p>
      {row.previousAmount != null && (
        <p>Previous · {formatMoney(row.previousAmount)}</p>
      )}
    </TooltipCard>
  );
}

/**
 * Horizontal category bars, because category names are long and a vertical
 * layout would rotate them or truncate them twice.
 *
 * The category colour comes from the same `categoryColor` mapping as the
 * dashboard donut and the transaction badges. When comparison is on, the
 * previous amount is a muted grey bar behind the current one rather than a
 * second hue - the colour maps to the category, not to the period.
 */
export default function CategorySpendingChart({ categories, compare = false }) {
  const height = Math.max(240, categories.length * 44 + 48);

  return (
    <div
      className="w-full"
      style={{ height }}
      role="img"
      aria-label="Spending by category"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={categories}
          layout="vertical"
          margin={{ top: 8, right: 20, left: 0, bottom: 0 }}
          barGap={2}
        >
          <CartesianGrid horizontal={false} {...REPORT_GRID_PROPS} />
          <XAxis
            type="number"
            tickLine={false}
            axisLine={false}
            tick={REPORT_AXIS_TICK}
            tickFormatter={formatMoney}
          />
          <YAxis
            type="category"
            dataKey="categoryName"
            width={112}
            tickLine={false}
            axisLine={false}
            tick={REPORT_AXIS_TICK}
            tickFormatter={(value) => truncateLabel(value, 15)}
          />
          <Tooltip cursor={REPORT_CURSOR} content={<ChartTooltip />} />
          {compare && (
            <Bar
              dataKey="previousAmount"
              name="Previous"
              fill={REPORT_PREVIOUS_COLOR}
              radius={[0, 4, 4, 0]}
              barSize={10}
              isAnimationActive={false}
            />
          )}
          <Bar
            dataKey="amount"
            name="This period"
            radius={[0, 4, 4, 0]}
            barSize={compare ? 10 : 16}
            isAnimationActive={false}
          >
            {categories.map((entry) => (
              <Cell
                key={entry.categoryId ?? 'uncategorised'}
                fill={categoryColor(entry.categoryName)}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
