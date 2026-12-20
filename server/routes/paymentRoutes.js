import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listPayments, getPayment, createPayment, paymentValidator } from '../controllers/paymentController.js';

const router = Router();
router.use(protect);
router.get('/', listPayments);
router.post('/', paymentValidator, validate, createPayment);
router.get('/:id', getPayment);
export default router;
