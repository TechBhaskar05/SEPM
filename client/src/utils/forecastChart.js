/**
 * Pure data helpers for the category forecast chart.
 *
 * Kept out of the component so the series construction and colour softening
 * can be unit tested directly, and so `ForecastChart.jsx` only exports a
 * component (React Fast Refresh requires that).
 */

function shortPeriodLabel(period) {
  const date = new Date(`${period}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(period);

  return date.toLocaleDateString('en-IN', {
    month: 'short',
    timeZone: 'UTC',
  });
}

/**
 * Mixes a hex colour toward white. The result is lighter and therefore less
 * saturated than the source, while staying recognisably the same hue - the
 * visual cue for "same category, provisional value".
 */
export function softenColor(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(hex ?? ''));
  if (!match) return hex;

  const value = Number.parseInt(match[1], 16);
  const mix = (channel) => Math.round(channel + (255 - channel) * 0.62);
  const red = mix((value >> 16) & 255);
  const green = mix((value >> 8) & 255);
  const blue = mix(value & 255);

  return `#${[red, green, blue]
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

/** Combines the historical months and the forecast into one chart series. */
export function buildForecastSeries(history = [], forecast = null) {
  const series = history.map((entry) => ({
    period: entry.period,
    label: shortPeriodLabel(entry.period),
    amount: entry.amount,
    isProjected: false,
  }));

  if (forecast) {
    series.push({
      period: forecast.period,
      label: shortPeriodLabel(forecast.period),
      amount: forecast.amount,
      isProjected: true,
    });
  }

  return series;
}
