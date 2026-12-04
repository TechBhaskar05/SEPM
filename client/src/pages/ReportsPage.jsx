import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  FileBarChart,
  Percent,
  PieChart,
  TrendingUp,
  Wallet,
} from 'lucide-react';

import Button from '../components/common/Button.jsx';
import Card from '../components/common/Card.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Input from '../components/common/Input.jsx';
import Skeleton from '../components/common/Skeleton.jsx';
import BudgetUtilizationPanel from '../components/reports/BudgetUtilizationPanel.jsx';
import CategorySpendingPanel from '../components/reports/CategorySpendingPanel.jsx';
import ForecastPanel from '../components/reports/ForecastPanel.jsx';
import IncomeExpensePanel from '../components/reports/IncomeExpensePanel.jsx';
import ReportTabs from '../components/reports/ReportTabs.jsx';
import SavingsRatePanel from '../components/reports/SavingsRatePanel.jsx';
import YearlyComparisonPanel from '../components/reports/YearlyComparisonPanel.jsx';
import { getReports } from '../services/reportService.js';
import { currentPeriod, formatPeriod } from '../utils/formatters.js';

/**
 * Reports: one filter pair, one card, six views.
 *
 * The month picker and comparison switch live above the tabs because they
 * scope every aggregate view. Keeping the tab panels inside one card - rather
 * than five cards on one page - is what makes the shared grid, type and
 * colour rules read as one report rather than a collage.
 */

const TABS = [
  { id: 'income-expense', label: 'Income vs Expense', icon: BarChart3 },
  { id: 'categories', label: 'Category Spending', icon: PieChart },
  { id: 'savings', label: 'Savings Rate', icon: Percent },
  { id: 'budgets', label: 'Budget Utilization', icon: Wallet },
  { id: 'yearly', label: 'Yearly Comparison', icon: CalendarRange },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp },
];

const TAB_TITLES = Object.fromEntries(TABS.map((tab) => [tab.id, tab.label]));

function tabDescription(tabId, period, report, compare) {
  const selected = report?.period ?? period;
  const comparison = report?.comparisonPeriod;

  switch (tabId) {
    case 'income-expense':
      return `Income and spending for ${formatPeriod(selected)}${
        compare && comparison
          ? `, compared with ${formatPeriod(comparison)}`
          : ''
      }.`;
    case 'categories':
      return `Where the money went in ${formatPeriod(selected)}.`;
    case 'savings':
      return `How much of ${formatPeriod(selected)} income was left after expenses.`;
    case 'budgets':
      return `Progress against the budgets you set for ${formatPeriod(selected)}.`;
    case 'yearly':
      return `Income and spending across ${
        report?.yearlyComparison?.year ?? String(selected).slice(0, 4)
      }.`;
    case 'forecast':
      return `Projected spending after ${formatPeriod(selected)}, with an anomaly check.`;
    default:
      return '';
  }
}

function CompareSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 self-start rounded-control text-sm font-medium text-text-secondary transition-colors hover:text-text focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none sm:self-auto"
    >
      <span
        className={`relative h-5 w-9 shrink-0 rounded-pill transition-colors duration-200 ${
          checked ? 'bg-primary' : 'bg-border-strong'
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-neutral-50 shadow transition-transform duration-200 ${
            checked ? 'translate-x-4' : ''
          }`}
        />
      </span>
      Compare to previous period
    </button>
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-card border border-border bg-danger-subtle px-4 py-3 text-sm text-danger"
    >
      <span>{message}</span>
      <Button variant="ghost" size="sm" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading reports</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function ReportsPage() {
  const [period, setPeriod] = useState(currentPeriod);
  const [compare, setCompare] = useState(true);
  const [activeTab, setActiveTab] = useState('income-expense');
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const latestRequest = useRef(0);

  const fetchReport = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError(null);

    try {
      const result = await getReports({ period, compare });
      if (requestId !== latestRequest.current) return;
      setReport(result);
    } catch (fetchError) {
      if (requestId !== latestRequest.current) return;
      setReport(null);
      setError(
        fetchError?.message ?? 'Could not load these reports. Try again.',
      );
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [period, compare]);

  useEffect(() => {
    // Fetching on mount and whenever the filters change is the point of this
    // effect. The request-id guard drops a slow earlier response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReport();

    return () => {
      latestRequest.current += 1;
    };
  }, [fetchReport]);

  function handlePeriodChange(event) {
    // A cleared native month input should keep the last valid month rather than
    // sending an empty period the API would reject.
    if (event.target.value) setPeriod(event.target.value);
  }

  const description = tabDescription(activeTab, period, report, compare);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-[200px]">
          <Input
            label="Month"
            size="sm"
            type="month"
            value={period}
            onChange={handlePeriodChange}
          />
        </div>
        <CompareSwitch checked={compare} onChange={setCompare} />
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchReport} />}

      <Card padded={false}>
        <div className="border-b border-border px-4 pt-4">
          <ReportTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </div>

        <div
          role="tabpanel"
          id={`report-panel-${activeTab}`}
          aria-labelledby={`report-tab-${activeTab}`}
          className="p-5"
        >
          <div className="mb-5">
            <h2 className="text-base font-semibold text-text">
              {TAB_TITLES[activeTab]}
            </h2>
            <p className="mt-0.5 text-sm text-text-secondary">{description}</p>
          </div>

          {activeTab === 'forecast' ? (
            <ForecastPanel period={period} />
          ) : loading ? (
            <ReportSkeleton />
          ) : report ? (
            <>
              {activeTab === 'income-expense' && (
                <IncomeExpensePanel data={report.incomeExpense} />
              )}
              {activeTab === 'categories' && (
                <CategorySpendingPanel
                  data={report.categorySpending}
                  compare={compare}
                />
              )}
              {activeTab === 'savings' && (
                <SavingsRatePanel data={report.savingsRate} compare={compare} />
              )}
              {activeTab === 'budgets' && (
                <BudgetUtilizationPanel
                  data={report.budgetUtilization}
                  compare={compare}
                />
              )}
              {activeTab === 'yearly' && (
                <YearlyComparisonPanel data={report.yearlyComparison} />
              )}
            </>
          ) : (
            <EmptyState
              compact
              icon={FileBarChart}
              title="No report available"
              description="Try another month or reload the report."
            />
          )}
        </div>
      </Card>
    </div>
  );
}
