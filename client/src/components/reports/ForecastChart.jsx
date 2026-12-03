import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { categoryColor } from '../../utils/categoryColors.js';
import { buildForecastSeries, softenColor } from '../../utils/forecastChart.js';
import { formatMoney, formatPeriod } from '../../utils/formatters.js';

/**
 * Monthly category spend, with the next period as a clearly provisional bar.
 *
 * History uses the category's established colour and a solid fill. The
 * forecast reuses that same hue, lightened and desaturated, with a dashed
 * outline and a "Projected" label so predicted and actual values cannot be
 * confused even when colour vision or a printed copy removes the hue
 * difference.
 */

const PROJECTED_LABEL = 'Projected';

function ChartTooltip({ active, payload, categoryName }) {
  if (!active || !payload?.length) return null;

  const item = payload[0].payload;

  return (
    <div className="rounded-control border border-border bg-surface px-3 py-2 text-xs shadow-card-raised">
      <p className="font-semibold text-text">
        {item.isProjected
          ? `${PROJECTED_LABEL} · ${categoryName}`
          : categoryName}
      </p>
      <p className="mt-0.5 tabular-nums text-text-secondary">
        {formatPeriod(item.period)} · {formatMoney(item.amount)}
      </p>
    </div>
  );
}

function ProjectedLabel({ x, y, index, projectedIndex }) {
  if (index !== projectedIndex) return null;

  return (
    <text
      x={x}
      y={y - 9}
      textAnchor="start"
      fill="var(--c-text-secondary)"
      fontSize={11}
      fontWeight={600}
    >
      {PROJECTED_LABEL}
    </text>
  );
}

export default function ForecastChart({
  categoryName,
  history = [],
  forecast = null,
}) {
  const color = categoryColor(categoryName);
  const projectedColor = softenColor(color);
  const data = buildForecastSeries(history, forecast);
  const projectedIndex = data.findIndex((entry) => entry.isProjected);

  if (data.length === 0) return null;

  return (
    <div className="w-full">
      <div
        className="relative h-64 w-full"
        role="img"
        aria-label={`Monthly spend for ${categoryName} with a projected next period`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 28, right: 40, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--c-border)"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval={0}
              tick={{ fontSize: 11, fill: 'var(--c-text-tertiary)' }}
            />
            <YAxis
              width={68}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: 'var(--c-text-tertiary)' }}
              tickFormatter={formatMoney}
            />
            <Tooltip
              cursor={{ fill: 'var(--c-bg-subtle)' }}
              content={<ChartTooltip categoryName={categoryName} />}
            />
            <Bar
              dataKey="amount"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            >
              {data.map((entry) => (
                <Cell
                  key={entry.period}
                  fill={entry.isProjected ? projectedColor : color}
                  stroke={entry.isProjected ? color : 'none'}
                  strokeWidth={entry.isProjected ? 1.5 : 0}
                  strokeDasharray={entry.isProjected ? '6 4' : undefined}
                />
              ))}
              <LabelList
                dataKey="amount"
                content={(props) => (
                  <ProjectedLabel {...props} projectedIndex={projectedIndex} />
                )}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
