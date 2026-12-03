import * as reportService from '../services/reportService.js';
import { forecastQuerySchema } from '../validators/reportValidator.js';

/**
 * HTTP layer for reports. Validation and response shaping only; the
 * aggregation and forecast belong to reportService.
 */
export async function getForecast(req, res) {
  const { categoryId, months } = forecastQuerySchema.parse(req.query);
  const report = await reportService.getCategoryForecast(req.user.id, {
    categoryId,
    months,
  });

  res.json(report);
}
