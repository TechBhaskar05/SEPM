import { useCallback, useEffect, useRef, useState } from 'react';
import { FileBarChart } from 'lucide-react';

import Card from '../components/common/Card.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Select from '../components/common/Select.jsx';
import Skeleton from '../components/common/Skeleton.jsx';
import AnomalyAlert from '../components/reports/AnomalyAlert.jsx';
import ForecastChart from '../components/reports/ForecastChart.jsx';
import { listCategories } from '../services/categoryService.js';
import { getCategoryForecast } from '../services/reportService.js';
import { formatPeriod } from '../utils/formatters.js';

/**
 * Reports currently centres on the category forecast. The anomaly banner is
 * part of the same payload: the server flags the threshold deterministically
 * and only supplies `explanation` when AI produced text.
 */

const DISMISSED_ANOMALIES_KEY = 'fintrack-dismissed-ai-anomalies';

function readDismissedAnomalies() {
  try {
    const parsed = JSON.parse(
      sessionStorage.getItem(DISMISSED_ANOMALIES_KEY) ?? '[]',
    );
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function anomalyFingerprint(report) {
  const anomaly = report?.anomaly;
  if (!anomaly?.detected || !anomaly.explanation) return null;

  return [
    report.category?.id,
    report.period,
    anomaly.currentSpend,
    anomaly.historicalAverage,
  ].join(':');
}

function ErrorBanner({ message }) {
  return (
    <p
      role="alert"
      className="rounded-card border border-border bg-danger-subtle px-4 py-3 text-sm text-danger"
    >
      {message}
    </p>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading report</span>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function ReportsPage() {
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dismissedAnomalies, setDismissedAnomalies] = useState(
    readDismissedAnomalies,
  );
  const latestRequest = useRef(0);

  const fetchReport = useCallback(async (id) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError(null);

    try {
      const result = await getCategoryForecast({ categoryId: id });
      if (requestId !== latestRequest.current) return;
      setReport(result);
    } catch (fetchError) {
      if (requestId !== latestRequest.current) return;
      setReport(null);
      setError(fetchError?.message ?? 'Could not load this report. Try again.');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    listCategories()
      .then((result) => {
        if (cancelled) return;
        setCategories(result);

        if (result.length === 0) {
          setLoading(false);
          return;
        }

        setCategoryId(result[0].id);
        fetchReport(result[0].id);
      })
      .catch((fetchError) => {
        if (cancelled) return;
        setError(
          fetchError?.message ?? 'Could not load your categories. Try again.',
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
      latestRequest.current += 1;
    };
  }, [fetchReport]);

  function handleCategoryChange(event) {
    const nextId = event.target.value;
    setCategoryId(nextId);

    if (nextId) fetchReport(nextId);
    else {
      latestRequest.current += 1;
      setReport(null);
      setLoading(false);
    }
  }

  function dismissAnomaly(fingerprint) {
    setDismissedAnomalies((previous) => {
      if (previous.includes(fingerprint)) return previous;
      const next = [...previous, fingerprint];

      try {
        sessionStorage.setItem(DISMISSED_ANOMALIES_KEY, JSON.stringify(next));
      } catch {
        // Dismissal still holds for this mount if storage is unavailable.
      }

      return next;
    });
  }

  const fingerprint = anomalyFingerprint(report);
  const showAnomaly =
    Boolean(fingerprint) && !dismissedAnomalies.includes(fingerprint);
  const description = report
    ? `${report.category.name} · ${formatPeriod(report.period)}`
    : 'Choose a category to see its monthly spend and projection.';

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}

      {showAnomaly && (
        <AnomalyAlert
          categoryName={report.category.name}
          explanation={report.anomaly.explanation}
          onDismiss={() => dismissAnomaly(fingerprint)}
        />
      )}

      <Card title="Spend forecast" description={description}>
        {categories.length > 0 && (
          <div className="mb-5 max-w-xs">
            <Select
              label="Category"
              size="sm"
              options={categories.map((category) => ({
                value: category.id,
                label: category.name,
              }))}
              value={categoryId}
              onChange={handleCategoryChange}
            />
          </div>
        )}

        {loading ? (
          <ReportSkeleton />
        ) : categories.length === 0 ? (
          <EmptyState
            compact
            icon={FileBarChart}
            title="No categories yet"
            description="Add a category to a transaction before requesting a forecast."
          />
        ) : report ? (
          <ForecastChart
            categoryName={report.category.name}
            history={report.history}
            forecast={report.forecast}
          />
        ) : (
          <EmptyState
            compact
            icon={FileBarChart}
            title="No report available"
            description="Choose another category or try again."
          />
        )}
      </Card>
    </div>
  );
}
