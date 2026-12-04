import * as reportService from '../services/reportService.js';
import {
  forecastQuerySchema,
  reportQuerySchema,
} from '../validators/reportValidator.js';

/**
 * HTTP layer for reports. Validation and response shaping only; the
 * aggregation and forecast belong to reportService.
 */
export async function getReports(req, res) {
  const { period, compare } = reportQuerySchema.parse(req.query);
  const report = await reportService.getReports(req.user.id, {
    period,
    compare,
  });

  res.json(report);
}

export async function getForecast(req, res) {
  const { categoryId, months, period } = forecastQuerySchema.parse(req.query);
  const report = await reportService.getCategoryForecast(req.user.id, {
    categoryId,
    months,
    period,
  });

  res.json(report);
}
