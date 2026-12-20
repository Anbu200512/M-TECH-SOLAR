import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listCustomers, getCustomer, createCustomer, updateCustomer, deleteCustomer, customerValidator } from '../controllers/customerController.js';

const router = Router();
router.use(protect);
router.get('/', listCustomers);
router.post('/', customerValidator, validate, createCustomer);
router.get('/:id', getCustomer);
router.put('/:id', customerValidator, validate, updateCustomer);
router.delete('/:id', authorize('ADMIN'), deleteCustomer);
export default router;
