/**
 * Shared chart tooltip shell.
 *
 * Recharts' default tooltip uses browser-default typography and surface
 * colours, which is exactly the kind of seam that makes a set of charts look
 * assembled rather than designed. Each chart supplies its own rows; the frame
 * and type stay the same everywhere.
 */
export default function TooltipCard({ title, children }) {
  return (
    <div className="rounded-control border border-border bg-surface px-3 py-2 text-xs shadow-card-raised">
      {title && <p className="font-semibold text-text">{title}</p>}
      <div className="mt-0.5 space-y-0.5 tabular-nums text-text-secondary">
        {children}
      </div>
    </div>
  );
}
