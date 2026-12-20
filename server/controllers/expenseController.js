import { body } from 'express-validator';
import Expense from '../models/Expense.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { escapeRegex } from '../utils/helpers.js';

export const expenseValidator = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be valid')
];

export const listExpenses = asyncHandler(async (req, res) => {
  const { q, category, from, to, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (q) filter.title = new RegExp(escapeRegex(q), 'i');
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) { const d = new Date(to); d.setHours(23,59,59,999); filter.date.$lte = d; }
  }
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total, agg] = await Promise.all([
    Expense.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(Number(limit)),
    Expense.countDocuments(filter),
    Expense.aggregate([{ $match: filter }, { $group: { _id: null, total: { $sum: '$amount' } } }])
  ]);
  ok(res, { items, total, sum: agg[0]?.total || 0, page: Number(page), limit: Number(limit) });
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.create({ ...req.body, createdBy: req.user._id });
  ok(res, expense, 'Expense added', 201);
});

export const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!expense) throw new AppError('Expense not found', 404);
  ok(res, expense, 'Expense updated');
});

export const deleteExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findByIdAndDelete(req.params.id);
  if (!expense) throw new AppError('Expense not found', 404);
  ok(res, { id: req.params.id }, 'Expense deleted');
});
