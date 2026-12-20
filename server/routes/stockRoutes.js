import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { listStockTransactions, lowStockProducts } from '../controllers/stockController.js';

const router = Router();
router.use(protect);
router.get('/transactions', listStockTransactions);
router.get('/low', lowStockProducts);
export default router;
