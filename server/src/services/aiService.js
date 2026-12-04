import { z } from 'zod';

import { chatCompletion } from '../lib/groqClient.js';

/**
 * AI features, with deterministic fallbacks.
 *
 * Every exported function catches its own failure, logs a warning and returns
 * null. Nothing here throws to a controller or changes an underlying request's
 * status code (conventions.md, "AI integration rules"). The decision and the
 * numbers always come from deterministic services; this module only turns them
 * into language or a category suggestion.
 */

const DEFAULT_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Housing',
  'Utilities',
  'Health',
  'Entertainment',
  'Shopping',
  'Salary',
  'Other',
];

/** Strict shape for suggestCategory; extra fields are treated as a failure. */
const categorySuggestionSchema = z
  .object({
    category: z.string().trim().min(1).max(80),
    subcategory: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MONEY_FIELDS = [
  'totalBalance',
  'totalIncome',
  'totalExpenses',
  'savings',
];

function formatInr(paise) {
  const value = Number(paise);
  return Number.isFinite(value) ? inrFormatter.format(value / 100) : '₹0.00';
}

function formatReportMoney(reportNumbers) {
  if (!reportNumbers || typeof reportNumbers !== 'object') return reportNumbers;

  const formatted = { ...reportNumbers };

  for (const field of MONEY_FIELDS) {
    if (field in formatted) formatted[field] = formatInr(formatted[field]);
  }

  if (Array.isArray(formatted.categoryBreakdown)) {
    formatted.categoryBreakdown = formatted.categoryBreakdown.map((row) =>
      row && typeof row === 'object' && 'amount' in row
        ? { ...row, amount: formatInr(row.amount) }
        : row,
    );
  }

  return formatted;
}

function warn(operation, error) {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`[aiService] ${operation} failed: ${message}`);
}

function trimText(content) {
  const text = String(content ?? '').trim();
  return text === '' ? null : text;
}

/**
 * Suggests a category for a transaction description.
 *
 * Requests a strict JSON object and validates it before returning. A malformed
 * payload or any transport failure is null, which lets the caller leave the
 * transaction uncategorised.
 *
 * @param {string} transactionText  Description plus any useful context.
 * @returns {Promise<{category: string, subcategory: string|null}|null>}
 */
export async function suggestCategory(transactionText) {
  try {
    const content = await chatCompletion({
      messages: [
        {
          role: 'system',
          content:
            'You categorize personal finance transactions. ' +
            'Reply with ONLY compact JSON, no markdown or prose. ' +
            'Schema: {"category":string,"subcategory":string|null}. ' +
            `Use exactly one category from: ${DEFAULT_CATEGORIES.join(', ')}. ` +
            'Use "Other" when uncertain.',
        },
        {
          role: 'user',
          content: `Transaction: ${String(transactionText ?? '').trim()}`,
        },
      ],
      temperature: 0,
      maxTokens: 80,
      responseFormat: { type: 'json_object' },
    });

    const parsed = categorySuggestionSchema.parse(JSON.parse(content));

    return {
      category: parsed.category,
      subcategory: parsed.subcategory ?? null,
    };
  } catch (error) {
    warn('suggestCategory', error);
    return null;
  }
}

/**
 * Writes a one- or two-sentence monthly summary over already-calculated
 * numbers. It is told not to calculate or invent figures.
 *
 * @param {object} reportNumbers  Summary totals and category breakdown.
 * @returns {Promise<string|null>} Plain text, or null on any failure.
 */
export async function generateMonthlySummary(reportNumbers) {
  try {
    const content = await chatCompletion({
      messages: [
        {
          role: 'system',
          content:
            'Write a concise 1-2 sentence monthly finance summary. ' +
            'Use only the numbers supplied; never invent or recalculate figures. ' +
            'Monetary values are already formatted INR strings; use them exactly as supplied, ' +
            'without converting, stripping symbols or restating them as paise. ' +
            'Do not give advice or use markdown. Return plain text only.',
        },
        {
          role: 'user',
          content: `Monthly report: ${JSON.stringify(formatReportMoney(reportNumbers))}`,
        },
      ],
      temperature: 0.2,
      maxTokens: 120,
    });

    return trimText(content);
  } catch (error) {
    warn('generateMonthlySummary', error);
    return null;
  }
}

/**
 * Explains a deterministic anomaly flag in one sentence. Amounts are integer
 * paise at the API boundary; the prompt receives preformatted INR strings.
 *
 * @param {string} categoryName
 * @param {number} currentAmount
 * @param {number} historicalAverage
 * @returns {Promise<string|null>} Plain text, or null on any failure.
 */
export async function explainAnomaly(
  categoryName,
  currentAmount,
  historicalAverage,
) {
  try {
    const content = await chatCompletion({
      messages: [
        {
          role: 'system',
          content:
            'Explain in one short sentence why this category spend is unusual. ' +
            'Use only the supplied numbers; do not calculate, advise or use markdown. ' +
            'Monetary values are already formatted INR strings; use them exactly as supplied ' +
            'and never restate them as paise. Return plain text only.',
        },
        {
          role: 'user',
          content:
            `Category: ${categoryName}. Current spend: ${formatInr(currentAmount)}. ` +
            `Historical average: ${formatInr(historicalAverage)}.`,
        },
      ],
      temperature: 0.2,
      maxTokens: 80,
    });

    return trimText(content);
  } catch (error) {
    warn('explainAnomaly', error);
    return null;
  }
}
