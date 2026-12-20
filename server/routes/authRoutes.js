import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, me, logout, loginValidator } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, message: { success: false, message: 'Too many login attempts, try later' } });

router.post('/login', limiter, loginValidator, validate, login);
router.post('/logout', protect, logout);
router.get('/me', protect, me);

export default router;
