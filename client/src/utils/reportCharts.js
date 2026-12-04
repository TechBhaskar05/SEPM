import { formatMoney } from './formatters.js';

/**
 * Shared presentation rules for the Reports charts.
 *
 * Every chart uses the same axis tick style, dashed grid, hover cursor and
 * income/expense colours. Keeping those values here is what stops five tab
 * panels from slowly turning into five unrelated widgets.
 */

export const REPORT_INCOME_COLOR = '#10B981';
export const REPORT_EXPENSE_COLOR = '#E11D48';
export const REPORT_PREVIOUS_COLOR = '#94A3B8';

export const REPORT_AXIS_TICK = {
  fontSize: 11,
  fill: 'var(--c-text-tertiary)',
};

export const REPORT_GRID_PROPS = {
  stroke: 'var(--c-border)',
  strokeDasharray: '3 3',
};

export const REPORT_CURSOR = {
  fill: 'var(--c-bg-subtle)',
};

/** "2026-10" -> "Oct 26", for a compact chart x-axis. */
export function shortPeriodLabel(period) {
  const date = new Date(`${period}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return String(period ?? '');

  return date.toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

/** Truncates a category label for a recharts Y-axis. */
export function truncateLabel(value, maxLength = 15) {
  const label = String(value ?? '');
  if (label.length <= maxLength) return label;
  return `${label.slice(0, Math.max(1, maxLength - 1))}…`;
}

/** Signed paise, for a "vs previous" hint. */
export function signedMoney(paise) {
  const value = Number(paise) || 0;
  return `${value > 0 ? '+' : ''}${formatMoney(value)}`;
}
