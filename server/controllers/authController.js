import jwt from 'jsonwebtoken';
import { body } from 'express-validator';
import User from '../models/User.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';

const sign = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

export const loginValidator = [
  body('identifier').trim().notEmpty().withMessage('Username or email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const user = await User.findOne({
    $or: [{ email: identifier.toLowerCase() }, { username: identifier }]
  }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new AppError('Invalid credentials', 401);
  if (!user.isActive) throw new AppError('Account is disabled', 403);
  user.lastLoginAt = new Date();
  await user.save();
  const token = sign(user._id);
  ok(res, { token, user: user.toSafeObject() }, 'Login successful');
});

export const me = asyncHandler(async (req, res) => {
  ok(res, { user: req.user.toSafeObject() });
});

export const logout = asyncHandler(async (req, res) => {
  // JWT is stateless; client drops token.
  ok(res, { loggedOut: true }, 'Logged out');
});
