import { useCallback, useEffect, useRef, useState } from 'react';
import { FileBarChart } from 'lucide-react';

import AnomalyAlert from './AnomalyAlert.jsx';
import ForecastChart from './ForecastChart.jsx';
import Button from '../common/Button.jsx';
import EmptyState from '../common/EmptyState.jsx';
import Select from '../common/Select.jsx';
import Skeleton from '../common/Skeleton.jsx';
import { listCategories } from '../../services/categoryService.js';
import { getCategoryForecast } from '../../services/reportService.js';
import { formatPeriod } from '../../utils/formatters.js';

/**
 * The pre-existing category forecast, now one tab among the aggregate reports.
 *
 * It owns its own category picker because a forecast is per category, while the
 * other report tabs are scoped only by the page's month filter. The anomaly
 * banner belongs here too: it is an observation about the forecast's category,
 * not a warning about the user's whole month.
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

function ForecastSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading forecast</span>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function ForecastPanel({ period }) {
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dismissedAnomalies, setDismissedAnomalies] = useState(
    readDismissedAnomalies,
  );
  const latestRequest = useRef(0);

  const fetchReport = useCallback(
    async (id) => {
      const requestId = ++latestRequest.current;
      setLoading(true);
      setError(null);

      try {
        const result = await getCategoryForecast({
          categoryId: id,
          period,
        });
        if (requestId !== latestRequest.current) return;
        setReport(result);
      } catch (fetchError) {
        if (requestId !== latestRequest.current) return;
        setReport(null);
        setError(
          fetchError?.message ?? 'Could not load this forecast. Try again.',
        );
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [period],
  );

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await listCategories();
      setCategories(result);

      if (result.length === 0) {
        setLoading(false);
        return;
      }

      setCategoryId(result[0].id);
    } catch (fetchError) {
      setError(
        fetchError?.message ?? 'Could not load your categories. Try again.',
      );
      setLoading(false);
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
  }, []);

  // The category picker and the page's month filter are both dependencies of
  // the forecast: changing either refetches, and the request id drops an older
  // response that lands late.
  useEffect(() => {
    if (!categoryId) return undefined;

    // Fetching when the category or month changes is the point of this effect;
    // there is no event that could replace it. The request id inside
    // `fetchReport` drops a slower earlier response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReport(categoryId);

    return () => {
      latestRequest.current += 1;
    };
  }, [categoryId, fetchReport]);

  function handleCategoryChange(event) {
    const nextId = event.target.value;
    setCategoryId(nextId);

    if (!nextId) {
      latestRequest.current += 1;
      setReport(null);
      setLoading(false);
    }
  }

  function handleRetry() {
    if (categories.length === 0) loadCategories();
    else if (categoryId) fetchReport(categoryId);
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

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} onRetry={handleRetry} />}

      {showAnomaly && report && (
        <AnomalyAlert
          categoryName={report.category.name}
          explanation={report.anomaly.explanation}
          onDismiss={() => dismissAnomaly(fingerprint)}
        />
      )}

      {categories.length > 0 && (
        <div className="max-w-xs">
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
        <ForecastSkeleton />
      ) : categories.length === 0 ? (
        <EmptyState
          compact
          icon={FileBarChart}
          title="No categories yet"
          description="Add a category to a transaction before requesting a forecast."
        />
      ) : report ? (
        <>
          <p className="text-xs text-text-tertiary">
            {report.category.name} · {formatPeriod(report.period)}
          </p>
          <ForecastChart
            categoryName={report.category.name}
            history={report.history}
            forecast={report.forecast}
          />
        </>
      ) : (
        <EmptyState
          compact
          icon={FileBarChart}
          title="No forecast available"
          description="Choose another category or try again."
        />
      )}
    </div>
  );
}
