import { Router } from 'express';

import * as reportController from '../controllers/reportController.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = Router();

// Reports are always the signed-in user's own data.
router.use(authMiddleware);

router.get('/forecast', reportController.getForecast);
router.get('/', reportController.getReports);

export default router;
