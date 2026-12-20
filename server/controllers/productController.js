import { body } from 'express-validator';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import StockTransaction from '../models/StockTransaction.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { escapeRegex } from '../utils/helpers.js';
import { getSettings } from '../services/settingsService.js';

export const productValidator = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('sellingPrice').isFloat({ min: 0 }).withMessage('Selling price must be valid'),
  body('gstPercent').optional().isFloat({ min: 0 }).withMessage('GST must be valid')
];

export const listProducts = asyncHandler(async (req, res) => {
  const { q, category, status, page = 1, limit = 50, lowStock } = req.query;
  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { brand: rx }, { modelNumber: rx }, { categoryName: rx }];
  }
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (lowStock === 'true') filter.$expr = { $lte: ['$stockQty', '$minStockLevel'] };
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Product.countDocuments(filter)
  ]);
  ok(res, { items, total, page: Number(page), limit: Number(limit) });
});

export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name');
  if (!product) throw new AppError('Product not found', 404);
  ok(res, product);
});

export const createProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.category) {
    const cat = await Category.findById(payload.category);
    if (cat) payload.categoryName = cat.name;
  }
  if (payload.sku) {
    const dup = await Product.findOne({ sku: payload.sku });
    if (dup) throw new AppError('Product SKU already exists', 409);
  }
  const product = await Product.create(payload);
  if (Number(product.stockQty) !== 0) {
    await StockTransaction.create({
      product: product._id, type: 'IN', quantity: Math.abs(product.stockQty),
      previousStock: 0, newStock: product.stockQty, note: 'Opening stock', createdBy: req.user._id
    });
  }
  ok(res, product, 'Product created', 201);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.category) {
    const cat = await Category.findById(payload.category);
    payload.categoryName = cat ? cat.name : payload.categoryName || '';
  }
  if (payload.sku) {
    const dup = await Product.findOne({ sku: payload.sku, _id: { $ne: req.params.id } });
    if (dup) throw new AppError('Product SKU already exists', 409);
  }
  const existing = await Product.findById(req.params.id);
  if (!existing) throw new AppError('Product not found', 404);
  const product = await Product.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  ok(res, product, 'Product updated');
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404);
  product.status = 'INACTIVE';
  await product.save();
  ok(res, { id: product._id }, 'Product deactivated');
});

export const adjustStock = asyncHandler(async (req, res) => {
  const { quantity, type, note } = req.body; // type: IN/OUT/ADJUSTMENT, quantity: positive number
  const qty = Number(quantity);
  if (!qty || qty <= 0) throw new AppError('Quantity must be greater than 0');
  if (!['IN', 'OUT', 'ADJUSTMENT'].includes(type)) throw new AppError('Invalid stock adjustment type');
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404);
  const settings = await getSettings();
  const prev = Number(product.stockQty || 0);
  let next = prev;
  if (type === 'IN') next = prev + qty;
  if (type === 'OUT') next = prev - qty;
  if (type === 'ADJUSTMENT') next = qty; // set to absolute
  if (next < 0 && !settings.allowNegativeStock) throw new AppError('Stock cannot go negative');
  product.stockQty = next;
  await product.save();
  const tx = await StockTransaction.create({
    product: product._id, type, quantity: type === 'ADJUSTMENT' ? (next - prev) : qty,
    previousStock: prev, newStock: next, note: note || '', createdBy: req.user._id, referenceType: 'MANUAL'
  });
  ok(res, { product, transaction: tx }, 'Stock updated');
});

export const stockHistory = asyncHandler(async (req, res) => {
  const items = await StockTransaction.find({ product: req.params.id }).sort({ createdAt: -1 }).limit(100).populate('createdBy', 'name');
  ok(res, items);
});
