/**
 * Reports tab strip.
 *
 * A real tablist rather than a row of links: the panels are alternate views of
 * the same selected period, not routes. The strip scrolls horizontally on
 * phones so six reports never force the page wider than the viewport.
 */
export default function ReportTabs({ tabs, active, onChange }) {
  function handleKeyDown(event, index) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      return;
    }

    event.preventDefault();

    let nextIndex = index;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    }
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    }

    const nextTab = tabs[nextIndex];
    onChange(nextTab.id);
    document.getElementById(`report-tab-${nextTab.id}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Report type"
      className="flex gap-1 overflow-x-auto pb-3"
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === active;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            id={`report-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`report-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={[
              'inline-flex shrink-0 items-center gap-2 rounded-control px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-200',
              selected
                ? 'bg-primary-subtle text-primary-on-subtle'
                : 'text-text-secondary hover:bg-bg-subtle hover:text-text',
            ].join(' ')}
          >
            {Icon && <Icon className="size-4" aria-hidden="true" />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
