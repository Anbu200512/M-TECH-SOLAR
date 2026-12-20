import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listExpenses, createExpense, updateExpense, deleteExpense, expenseValidator } from '../controllers/expenseController.js';

const router = Router();
router.use(protect);
router.get('/', listExpenses);
router.post('/', expenseValidator, validate, createExpense);
router.put('/:id', expenseValidator, validate, updateExpense);
router.delete('/:id', authorize('ADMIN'), deleteExpense);
export default router;
