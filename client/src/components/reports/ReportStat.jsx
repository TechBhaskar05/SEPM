const TONES = {
  neutral: 'text-text',
  primary: 'text-primary',
  success: 'text-success',
  danger: 'text-danger',
};

/**
 * One compact figure inside a report.
 *
 * These are deliberately quieter than the dashboard's SummaryCard: the chart
 * is the report's subject, and the figures are the context around it. A shared
 * component keeps that hierarchy identical across every tab.
 */
export default function ReportStat({ label, value, hint, tone = 'neutral' }) {
  return (
    <div className="rounded-control border border-border bg-bg-subtle px-3 py-2.5">
      <p className="text-xs font-medium text-text-tertiary">{label}</p>
      <p
        className={`mt-1 text-lg font-semibold tabular-nums ${TONES[tone] ?? TONES.neutral}`}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-text-tertiary">{hint}</p>}
    </div>
  );
}
