import mongoose from 'mongoose';
import { body } from 'express-validator';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Payment from '../models/Payment.js';
import StockTransaction from '../models/StockTransaction.js';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import { escapeRegex, round2 } from '../utils/helpers.js';
import { calculateInvoice, nextInvoiceNumber } from '../services/invoiceService.js';
import { getSettings, getCompanySnapshot } from '../services/settingsService.js';

export const invoiceValidator = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required')
];

const populateInvoice = (q) => q.populate('customer', 'name mobile email address city district state pincode gstin').populate('createdBy', 'name');

export const listInvoices = asyncHandler(async (req, res) => {
  const { q, status, paymentStatus, from, to, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (from || to) {
    filter.invoiceDate = {};
    if (from) filter.invoiceDate.$gte = new Date(from);
    if (to) { const d = new Date(to); d.setHours(23,59,59,999); filter.invoiceDate.$lte = d; }
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ invoiceNumber: rx }, { 'customerSnapshot.name': rx }, { 'customerSnapshot.mobile': rx }];
  }
  const skip = (Number(page) - 1) * Number(limit);
  const [items, total] = await Promise.all([
    Invoice.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Invoice.countDocuments(filter)
  ]);
  ok(res, { items, total, page: Number(page), limit: Number(limit) });
});

export const getInvoice = asyncHandler(async (req, res) => {
  const invoice = await populateInvoice(Invoice.findById(req.params.id));
  if (!invoice) throw new AppError('Invoice not found', 404);
  const payments = await Payment.find({ invoice: invoice._id }).populate('recordedBy', 'name').sort({ paymentDate: -1, createdAt: -1 });
  ok(res, { invoice, payments });
});

const buildCustomerSnapshot = async (customerId, walkIn = {}) => {
  if (customerId) {
    const c = await Customer.findById(customerId);
    if (!c) throw new AppError('Selected customer not found', 404);
    return {
      ref: c._id,
      snap: { name: c.name, mobile: c.mobile, email: c.email || '', address: c.address || '', city: c.city || '', district: c.district || '', state: c.state || '', pincode: c.pincode || '', gstin: c.gstin || '', stateCode: c.stateCode || '', customerType: c.customerType || 'INDIVIDUAL' }
    };
  }
  return {
    ref: null,
    snap: {
      name: walkIn.name || 'Walk-in Customer',
      mobile: walkIn.mobile || '',
      email: walkIn.email || '',
      address: walkIn.address || '',
      city: walkIn.city || '',
      district: walkIn.district || '',
      state: walkIn.state || '',
      pincode: walkIn.pincode || '',
      gstin: walkIn.gstin || '',
      stateCode: walkIn.stateCode || '',
      customerType: walkIn.customerType || 'INDIVIDUAL'
    }
  };
};

const applyStockForInvoice = async (invoice, userId, session, mode) => {
  const settings = await getSettings();
  for (const item of invoice.items) {
    if (!item.product) continue;
    const product = await Product.findById(item.product).session(session);
    if (!product) throw new AppError(`Product not found for item ${item.name}`);
    const prev = Number(product.stockQty || 0);
    const delta = Number(item.qty || 0);
    const next = mode === 'reduce' ? prev - delta : prev + delta;
    if (mode === 'reduce' && next < 0 && !settings.allowNegativeStock) {
      throw new AppError(`Insufficient stock for ${product.name}. Available: ${prev}`);
    }
    product.stockQty = next;
    await product.save({ session });
    await StockTransaction.create([{
      product: product._id,
      type: mode === 'reduce' ? 'SALE' : 'CANCEL_RESTORE',
      quantity: delta,
      previousStock: prev,
      newStock: next,
      referenceType: 'INVOICE',
      referenceId: invoice._id,
      note: `${mode === 'reduce' ? 'Sold in' : 'Restored from cancelled'} invoice ${invoice.invoiceNumber}`,
      createdBy: userId
    }], { session });
  }
};

const computePaymentStatus = (grandTotal, amountPaid) => {
  if (amountPaid <= 0) return 'UNPAID';
  if (amountPaid + 0.01 >= grandTotal) return 'PAID';
  return 'PARTIALLY_PAID';
};

export const createInvoice = asyncHandler(async (req, res) => {
  const { customerId, walkInCustomer, items, overallDiscountPercent, overallDiscountAmount, notes, terms, dueDate, taxMode, action, initialPayment } = req.body;
  const settings = await getSettings();
  const { ref: custRef, snap: customerSnapshot } = await buildCustomerSnapshot(customerId, walkInCustomer);

  // validate products & enrich items
  const enriched = [];
  for (const it of items) {
    let prodDoc = null;
    if (it.product) {
      prodDoc = await Product.findById(it.product);
      if (!prodDoc) throw new AppError(`Product not found: ${it.name || it.product}`);
      if (prodDoc.status !== 'ACTIVE') throw new AppError(`Product is inactive: ${prodDoc.name}`);
    }
    enriched.push({
      product: prodDoc?._id || it.product || null,
      name: it.name || prodDoc?.name,
      hsnCode: it.hsnCode ?? prodDoc?.hsnCode ?? '',
      unit: it.unit || prodDoc?.unit || 'Piece',
      qty: it.qty,
      rate: it.rate ?? prodDoc?.sellingPrice ?? 0,
      discountPercent: it.discountPercent || 0,
      discountAmount: it.discountAmount || 0,
      gstPercent: it.gstPercent ?? prodDoc?.gstPercent ?? 0
    });
  }

  const calc = await calculateInvoice({ items: enriched, overallDiscountPercent, overallDiscountAmount, customer: customerSnapshot, taxMode: taxMode || settings.invoice?.taxMode });

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const invoiceNumber = await nextInvoiceNumber(settings, session);
    const status = action === 'FINALIZE' ? 'FINALIZED' : 'DRAFT';

    let amountPaid = 0;
    if (status === 'FINALIZED' && initialPayment && Number(initialPayment.amount) > 0) {
      amountPaid = round2(Number(initialPayment.amount));
      if (amountPaid - calc.grandTotal > 0.01) throw new AppError('Payment amount cannot exceed invoice total');
    }
    const balanceAmount = round2(Math.max(0, calc.grandTotal - amountPaid));
    const paymentStatus = status === 'FINALIZED' ? computePaymentStatus(calc.grandTotal, amountPaid) : 'UNPAID';

    const invoice = await Invoice.create([{
      invoiceNumber,
      invoiceDate: req.body.invoiceDate || new Date(),
      dueDate: dueDate || null,
      status,
      paymentStatus,
      customer: custRef,
      customerSnapshot,
      companySnapshot: getCompanySnapshot(settings),
      items: calc.items,
      subTotal: calc.subTotal,
      itemDiscountTotal: calc.itemDiscountTotal,
      overallDiscountPercent: calc.overallDiscountPercent,
      overallDiscountAmount: calc.overallDiscountAmount,
      taxableAmount: calc.taxableAmount,
      cgstTotal: calc.cgstTotal,
      sgstTotal: calc.sgstTotal,
      igstTotal: calc.igstTotal,
      taxTotal: calc.taxTotal,
      roundOff: calc.roundOff,
      grandTotal: calc.grandTotal,
      amountPaid,
      balanceAmount,
      notes: notes ?? settings.invoice?.defaultNotes ?? '',
      terms: terms ?? settings.invoice?.defaultTerms ?? '',
      taxMode: calc.taxMode,
      isInterState: calc.isInterState,
      createdBy: req.user._id
    }], { session });

    const inv = invoice[0];

    if (status === 'FINALIZED') {
      await applyStockForInvoice(inv, req.user._id, session, 'reduce');
      if (amountPaid > 0) {
        await Payment.create([{
          invoice: inv._id,
          customer: custRef,
          paymentDate: initialPayment.paymentDate || new Date(),
          amount: amountPaid,
          method: initialPayment.method || 'CASH',
          reference: initialPayment.reference || '',
          notes: initialPayment.notes || 'Payment received at billing',
          recordedBy: req.user._id
        }], { session });
      }
    }

    await session.commitTransaction();
    const populated = await populateInvoice(Invoice.findById(inv._id));
    ok(res, populated, status === 'FINALIZED' ? 'Invoice generated' : 'Draft saved', 201);
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

export const updateInvoice = asyncHandler(async (req, res) => {
  // Only drafts can be edited
  const existing = await Invoice.findById(req.params.id);
  if (!existing) throw new AppError('Invoice not found', 404);
  if (existing.status !== 'DRAFT') throw new AppError('Only draft invoices can be edited');

  const { customerId, walkInCustomer, items, overallDiscountPercent, overallDiscountAmount, notes, terms, dueDate, taxMode, action, initialPayment } = req.body;
  const settings = await getSettings();
  const { ref: custRef, snap: customerSnapshot } = await buildCustomerSnapshot(customerId, walkInCustomer);

  const enriched = [];
  for (const it of items) {
    let prodDoc = null;
    if (it.product) {
      prodDoc = await Product.findById(it.product);
      if (!prodDoc) throw new AppError(`Product not found: ${it.name || it.product}`);
    }
    enriched.push({
      product: prodDoc?._id || it.product || null,
      name: it.name || prodDoc?.name,
      hsnCode: it.hsnCode ?? prodDoc?.hsnCode ?? '',
      unit: it.unit || prodDoc?.unit || 'Piece',
      qty: it.qty,
      rate: it.rate ?? prodDoc?.sellingPrice ?? 0,
      discountPercent: it.discountPercent || 0,
      discountAmount: it.discountAmount || 0,
      gstPercent: it.gstPercent ?? prodDoc?.gstPercent ?? 0
    });
  }
  const calc = await calculateInvoice({ items: enriched, overallDiscountPercent, overallDiscountAmount, customer: customerSnapshot, taxMode: taxMode || settings.invoice?.taxMode });

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const status = action === 'FINALIZE' ? 'FINALIZED' : 'DRAFT';
    let amountPaid = 0;
    if (status === 'FINALIZED' && initialPayment && Number(initialPayment.amount) > 0) {
      amountPaid = round2(Number(initialPayment.amount));
      if (amountPaid - calc.grandTotal > 0.01) throw new AppError('Payment amount cannot exceed invoice total');
    }
    const balanceAmount = round2(Math.max(0, calc.grandTotal - amountPaid));
    const paymentStatus = status === 'FINALIZED' ? computePaymentStatus(calc.grandTotal, amountPaid) : 'UNPAID';

    Object.assign(existing, {
      customer: custRef,
      customerSnapshot,
      companySnapshot: getCompanySnapshot(settings),
      items: calc.items,
      subTotal: calc.subTotal,
      itemDiscountTotal: calc.itemDiscountTotal,
      overallDiscountPercent: calc.overallDiscountPercent,
      overallDiscountAmount: calc.overallDiscountAmount,
      taxableAmount: calc.taxableAmount,
      cgstTotal: calc.cgstTotal,
      sgstTotal: calc.sgstTotal,
      igstTotal: calc.igstTotal,
      taxTotal: calc.taxTotal,
      roundOff: calc.roundOff,
      grandTotal: calc.grandTotal,
      amountPaid,
      balanceAmount,
      paymentStatus,
      status,
      notes: notes ?? existing.notes,
      terms: terms ?? existing.terms,
      dueDate: dueDate || existing.dueDate,
      taxMode: calc.taxMode,
      isInterState: calc.isInterState
    });
    await existing.save({ session });

    if (status === 'FINALIZED') {
      await applyStockForInvoice(existing, req.user._id, session, 'reduce');
      if (amountPaid > 0) {
        await Payment.create([{
          invoice: existing._id,
          customer: custRef,
          paymentDate: initialPayment.paymentDate || new Date(),
          amount: amountPaid,
          method: initialPayment.method || 'CASH',
          reference: initialPayment.reference || '',
          notes: initialPayment.notes || 'Payment received at billing',
          recordedBy: req.user._id
        }], { session });
      }
    }

    await session.commitTransaction();
    ok(res, await populateInvoice(Invoice.findById(existing._id)), status === 'FINALIZED' ? 'Invoice finalized' : 'Draft updated');
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

export const finalizeInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) throw new AppError('Invoice not found', 404);
  if (invoice.status !== 'DRAFT') throw new AppError('Only draft invoices can be finalized');
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    invoice.status = 'FINALIZED';
    invoice.paymentStatus = computePaymentStatus(invoice.grandTotal, invoice.amountPaid);
    invoice.balanceAmount = round2(Math.max(0, invoice.grandTotal - invoice.amountPaid));
    await invoice.save({ session });
    await applyStockForInvoice(invoice, req.user._id, session, 'reduce');
    await session.commitTransaction();
    ok(res, await populateInvoice(Invoice.findById(invoice._id)), 'Invoice finalized');
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally { session.endSession(); }
});

export const cancelInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) throw new AppError('Invoice not found', 404);
  if (invoice.status === 'CANCELLED') throw new AppError('Invoice already cancelled');
  const reason = req.body.reason || '';
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    if (invoice.status === 'FINALIZED') {
      await applyStockForInvoice(invoice, req.user._id, session, 'restore');
    }
    invoice.status = 'CANCELLED';
    invoice.cancelledAt = new Date();
    invoice.cancelReason = reason;
    invoice.balanceAmount = 0;
    await invoice.save({ session });
    await session.commitTransaction();
    ok(res, await populateInvoice(Invoice.findById(invoice._id)), 'Invoice cancelled');
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally { session.endSession(); }
});
