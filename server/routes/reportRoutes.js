import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { dashboard, salesReport, gstReport, outstandingReport, productSalesReport, expenseReport } from '../controllers/reportController.js';

const router = Router();
router.use(protect);
router.get('/dashboard', dashboard);
router.get('/sales', salesReport);
router.get('/gst', gstReport);
router.get('/outstanding', outstandingReport);
router.get('/product-sales', productSalesReport);
router.get('/expenses', expenseReport);
export default router;
