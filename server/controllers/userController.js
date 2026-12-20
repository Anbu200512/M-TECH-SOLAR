import { body } from 'express-validator';
import User from '../models/User.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';

export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).select('-password');
  ok(res, users);
});

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, username, password, role } = req.body;
  const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
  if (exists) throw new AppError('User with email/username already exists', 409);
  const user = await User.create({ name, email, username, password, role: role || 'BILLING_STAFF' });
  ok(res, user.toSafeObject(), 'User created', 201);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  const { name, email, username, role, isActive, password } = req.body;
  if (email && email.toLowerCase() !== user.email) {
    const dup = await User.findOne({ email: email.toLowerCase(), _id: { $ne: user._id } });
    if (dup) throw new AppError('Email already in use', 409);
    user.email = email.toLowerCase();
  }
  if (username && username !== user.username) {
    const dup = await User.findOne({ username, _id: { $ne: user._id } });
    if (dup) throw new AppError('Username already in use', 409);
    user.username = username;
  }
  if (name) user.name = name;
  if (role) user.role = role;
  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (password) user.password = password;
  await user.save();
  ok(res, user.toSafeObject(), 'User updated');
});

export const userValidators = [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('username').trim().notEmpty().withMessage('Username required'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password min 6 chars')
];
