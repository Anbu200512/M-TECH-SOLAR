import mongoose from 'mongoose';
import { body } from 'express-validator';
import Payment from '../models/Payment.js';
import Invoice from '../models/Invoice.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { round2, escapeRegex } from '../utils/helpers.js';

export const paymentValidator = [
  body('invoiceId').notEmpty().withMessage('Invoice is required'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  body('method').notEmpty().withMessage('Payment method is required')
];

const computePaymentStatus = (grandTotal, amountPaid) => {
  if (amountPaid <= 0) return 'UNPAID';
  if (amountPaid + 0.01 >= grandTotal) return 'PAID';
  return 'PARTIALLY_PAID';
};

export const listPayments = asyncHandler(async (req, res) => {
  const { q, method, from, to, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (method) filter.method = method;
  if (from || to) {
    filter.paymentDate = {};
    if (from) filter.paymentDate.$gte = new Date(from);
    if (to) { const d = new Date(to); d.setHours(23,59,59,999); filter.paymentDate.$lte = d; }
  }
  // search by invoice number/customer via populate post-filter
  let query = Payment.find(filter).populate('invoice', 'invoiceNumber customerSnapshot grandTotal').populate('recordedBy', 'name').sort({ paymentDate: -1, createdAt: -1 });
  const all = await query;
  let items = all;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    items = all.filter(p => rx.test(p.invoice?.invoiceNumber || '') || rx.test(p.invoice?.customerSnapshot?.name || ''));
  }
  const total = items.length;
  const start = (Number(page) - 1) * Number(limit);
  const paged = items.slice(start, start + Number(limit));
  ok(res, { items: paged, total, page: Number(page), limit: Number(limit) });
});

export const getPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id).populate('invoice').populate('recordedBy', 'name');
  if (!payment) throw new AppError('Payment not found', 404);
  ok(res, payment);
});

export const createPayment = asyncHandler(async (req, res) => {
  const { invoiceId, amount, method, paymentDate, reference, notes } = req.body;
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const invoice = await Invoice.findById(invoiceId).session(session);
    if (!invoice) throw new AppError('Invoice not found', 404);
    if (invoice.status === 'CANCELLED') throw new AppError('Cannot record payment for a cancelled invoice');
    if (invoice.status !== 'FINALIZED') throw new AppError('Payments can only be recorded for finalized invoices');
    const amt = round2(Number(amount));
    const balance = round2(invoice.grandTotal - invoice.amountPaid);
    if (amt - balance > 0.01) throw new AppError(`Payment exceeds outstanding balance (${balance.toFixed(2)})`);

    const payment = await Payment.create([{ invoice: invoice._id, customer: invoice.customer, paymentDate: paymentDate || new Date(), amount: amt, method, reference: reference || '', notes: notes || '', recordedBy: req.user._id }], { session });
    invoice.amountPaid = round2(invoice.amountPaid + amt);
    invoice.balanceAmount = round2(Math.max(0, invoice.grandTotal - invoice.amountPaid));
    invoice.paymentStatus = computePaymentStatus(invoice.grandTotal, invoice.amountPaid);
    await invoice.save({ session });

    await session.commitTransaction();
    const populated = await Payment.findById(payment[0]._id).populate('invoice', 'invoiceNumber customerSnapshot grandTotal amountPaid balanceAmount paymentStatus').populate('recordedBy', 'name');
    ok(res, populated, 'Payment recorded', 201);
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally { session.endSession(); }
});
