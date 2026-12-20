import mongoose from 'mongoose';
import StockTransaction from '../models/StockTransaction.js';
import Product from '../models/Product.js';
import { asyncHandler, ok } from '../utils/http.js';

export const listStockTransactions = asyncHandler(async (req, res) => {
  const { product, type, limit = 100 } = req.query;
  const filter = {};
  if (product) filter.product = product;
  if (type) filter.type = type;
  const items = await StockTransaction.find(filter).populate('product', 'name sku').populate('createdBy', 'name').sort({ createdAt: -1 }).limit(Number(limit));
  ok(res, items);
});

export const lowStockProducts = asyncHandler(async (req, res) => {
  const items = await Product.find({ status: 'ACTIVE', $expr: { $lte: ['$stockQty', '$minStockLevel'] } }).sort({ stockQty: 1 });
  ok(res, items);
});
