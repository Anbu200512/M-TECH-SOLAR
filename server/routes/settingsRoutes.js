import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getCompanySettings, updateCompanySettings, backupData } from '../controllers/settingsController.js';
import { restoreBackup } from '../controllers/backupController.js';
import { listUsers, createUser, updateUser } from '../controllers/userController.js';
import { body } from 'express-validator';

const router = Router();
router.use(protect);
router.get('/', getCompanySettings);
router.put('/', authorize('ADMIN'), updateCompanySettings);
router.get('/backup/export', authorize('ADMIN'), backupData);
router.post('/backup/restore', authorize('ADMIN'), restoreBackup);
router.get('/users', authorize('ADMIN'), listUsers);
router.post('/users', authorize('ADMIN'), [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('username').trim().notEmpty().withMessage('Username required'),
  body('password').isLength({ min: 6 }).withMessage('Password min 6 chars')
], validate, createUser);
router.put('/users/:id', authorize('ADMIN'), [
  body('email').optional().isEmail().withMessage('Valid email required'),
  body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password min 6 chars')
], validate, updateUser);

export default router;
