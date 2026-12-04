import { Router } from 'express';

import * as reportController from '../controllers/reportController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimiters.js';

const router = Router();

// Reports are always the signed-in user's own data.
router.use(authMiddleware);

router.get('/forecast', aiLimiter, reportController.getForecast);
router.get('/', reportController.getReports);

export default router;
