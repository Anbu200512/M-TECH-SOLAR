import { body } from 'express-validator';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { escapeRegex } from '../utils/helpers.js';

export const categoryValidator = [body('name').trim().notEmpty().withMessage('Category name is required')];

export const listCategories = asyncHandler(async (req, res) => {
  const items = await Category.find({ isActive: true }).sort({ name: 1 });
  ok(res, items);
});

export const createCategory = asyncHandler(async (req, res) => {
  const cat = await Category.create({ name: req.body.name.trim(), description: req.body.description || '' });
  ok(res, cat, 'Category created', 201);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!cat) throw new AppError('Category not found', 404);
  // sync categoryName on products
  await Product.updateMany({ category: cat._id }, { categoryName: cat.name });
  ok(res, cat, 'Category updated');
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const cat = await Category.findById(req.params.id);
  if (!cat) throw new AppError('Category not found', 404);
  cat.isActive = false;
  await cat.save();
  ok(res, { id: cat._id }, 'Category deleted');
});
