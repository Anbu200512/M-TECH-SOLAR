import { body } from 'express-validator';
import Customer from '../models/Customer.js';
import Invoice from '../models/Invoice.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { escapeRegex } from '../utils/helpers.js';

export const customerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('mobile').trim().notEmpty().withMessage('Mobile number is required')
];

export const listCustomers = asyncHandler(async (req, res) => {
  const { q, page = 1, limit = 20, type } = req.query;
  const filter = { isActive: true };
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { mobile: rx }, { email: rx }, { city: rx }];
  }
  if (type) filter.customerType = type;
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Customer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Customer.countDocuments(filter)
  ]);
  ok(res, { items, total, page: Number(page), limit: Number(limit) });
});

export const getCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);
  const invoices = await Invoice.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(50);
  const totals = await Invoice.aggregate([
    { $match: { customer: customer._id, status: { $ne: 'CANCELLED' } } },
    { $group: { _id: null, totalPurchases: { $sum: '$grandTotal' }, totalPaid: { $sum: '$amountPaid' }, balance: { $sum: '$balanceAmount' } } }
  ]);
  ok(res, { customer, invoices, stats: totals[0] || { totalPurchases: 0, totalPaid: 0, balance: 0 } });
});

export const createCustomer = asyncHandler(async (req, res) => {
  const payload = req.body;
  const existing = await Customer.findOne({ mobile: payload.mobile, isActive: true });
  if (existing) throw new AppError('Customer with this mobile number already exists', 409);
  const customer = await Customer.create(payload);
  ok(res, customer, 'Customer created', 201);
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const { mobile } = req.body;
  if (mobile) {
    const dup = await Customer.findOne({ mobile, _id: { $ne: req.params.id }, isActive: true });
    if (dup) throw new AppError('Another customer with this mobile number exists', 409);
  }
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!customer) throw new AppError('Customer not found', 404);
  ok(res, customer, 'Customer updated');
});

export const deleteCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);
  customer.isActive = false;
  await customer.save();
  ok(res, { id: customer._id }, 'Customer deleted');
});
