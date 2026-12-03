/**
 * Deterministic anomaly detection for category spend.
 *
 * The flag is a pure threshold comparison; it does not know about AI,
 * Prisma, the clock or any external service. `aiService` may later explain a
 * flag in words, but the decision itself belongs here so it stays testable and
 * reproducible.
 *
 * `exceeds` is strict (`>`), not `>=`: spending exactly the threshold multiple
 * is the boundary, not an anomaly.
 */

/** A category spending twice its historical average is flagged by default. */
export const DEFAULT_ANOMALY_THRESHOLD = 2;

/**
 * @param {number} currentSpend  Current period spend, in integer paise.
 * @param {number} historicalAverage  Historical per-period average, in paise.
 * @param {number} [threshold]  Multiple of the average that counts as
 *   anomalous. Defaults to 2.
 * @returns {boolean} True when `currentSpend > historicalAverage * threshold`.
 */
export function detectAnomaly(
  currentSpend,
  historicalAverage,
  threshold = DEFAULT_ANOMALY_THRESHOLD,
) {
  return currentSpend > historicalAverage * threshold;
}
