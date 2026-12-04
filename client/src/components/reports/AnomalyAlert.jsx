import { Sparkles, TriangleAlert, X } from 'lucide-react';

import Button from '../common/Button.jsx';

/**
 * Banner for a deterministic anomaly plus its nullable AI explanation.
 *
 * The explanation is the only AI-owned part. The alert is rendered by the page
 * only when the threshold fired and the text exists, so an unavailable model
 * leaves no empty box or placeholder behind.
 */
export default function AnomalyAlert({ categoryName, explanation, onDismiss }) {
  if (!explanation) return null;

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-card border border-warning/30 bg-warning-subtle p-4"
    >
      <TriangleAlert
        className="mt-0.5 size-5 shrink-0 text-warning-on-subtle"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold text-warning-on-subtle">
            {categoryName
              ? `Spending anomaly · ${categoryName}`
              : 'Spending anomaly'}
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-warning-on-subtle">
            <Sparkles className="size-3" aria-hidden="true" />
            AI-generated
          </span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">
          {explanation}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={X}
        aria-label="Dismiss anomaly explanation"
        onClick={onDismiss}
        className="text-warning-on-subtle enabled:hover:bg-warning/10"
      />
    </div>
  );
}
