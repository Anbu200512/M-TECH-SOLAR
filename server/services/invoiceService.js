import Invoice from '../models/Invoice.js';
import { round2, toNumber } from '../utils/helpers.js';
import { AppError } from '../utils/http.js';
import { getSettings } from './settingsService.js';

const stateCode = (s = '') => {
  const m = String(s).match(/(\d{2})/);
  return m ? m[1] : '';
};

export const resolveInterState = (company, customer) => {
  const cCode = stateCode(customer?.stateCode) || stateCode(company?.stateCode);
  const compCode = stateCode(company?.stateCode);
  if (cCode && compCode) return cCode !== compCode;
  const cState = (customer?.state || '').trim().toLowerCase();
  const compState = (company?.state || '').trim().toLowerCase();
  if (cState && compState) return cState !== compState;
  return false;
};

export const calculateInvoice = async ({ items = [], overallDiscountPercent = 0, overallDiscountAmount = 0, customer = {}, taxMode }) => {
  const settings = await getSettings();
  const mode = taxMode || settings.invoice?.taxMode || 'EXCLUSIVE';
  const interState = resolveInterState(settings, customer);

  if (!Array.isArray(items) || items.length === 0) throw new AppError('At least one item is required');

  const computedItems = items.map((item, idx) => {
    const qty = toNumber(item.qty);
    const rate = toNumber(item.rate);
    const gstPercent = toNumber(item.gstPercent);
    const discPct = toNumber(item.discountPercent);
    let discAmt = toNumber(item.discountAmount);
    if (qty <= 0) throw new AppError(`Item ${idx + 1}: quantity must be greater than 0`);
    if (rate < 0) throw new AppError(`Item ${idx + 1}: rate cannot be negative`);
    if (gstPercent < 0) throw new AppError(`Item ${idx + 1}: GST cannot be negative`);

    const base = qty * rate;
    if (!discAmt && discPct) discAmt = (base * discPct) / 100;
    if (discAmt > base) throw new AppError(`Item ${idx + 1}: discount exceeds amount`);
    const afterDiscount = base - discAmt;

    let taxableAmount, taxAmount, lineTotal;
    if (mode === 'INCLUSIVE') {
      taxableAmount = gstPercent ? afterDiscount / (1 + gstPercent / 100) : afterDiscount;
      taxAmount = afterDiscount - taxableAmount;
      lineTotal = afterDiscount;
    } else {
      taxableAmount = afterDiscount;
      taxAmount = (taxableAmount * gstPercent) / 100;
      lineTotal = taxableAmount + taxAmount;
    }

    const cgstPercent = interState ? 0 : gstPercent / 2;
    const sgstPercent = interState ? 0 : gstPercent / 2;
    const igstPercent = interState ? gstPercent : 0;
    const cgstAmount = interState ? 0 : taxAmount / 2;
    const sgstAmount = interState ? 0 : taxAmount / 2;
    const igstAmount = interState ? taxAmount : 0;

    return {
      product: item.product || null,
      name: String(item.name || '').trim(),
      hsnCode: String(item.hsnCode || '').trim(),
      unit: item.unit || 'Piece',
      qty: round2(qty),
      rate: round2(rate),
      discountPercent: round2(discPct),
      discountAmount: round2(discAmt),
      taxableAmount: round2(taxableAmount),
      gstPercent: round2(gstPercent),
      cgstPercent: round2(cgstPercent),
      sgstPercent: round2(sgstPercent),
      igstPercent: round2(igstPercent),
      cgstAmount: round2(cgstAmount),
      sgstAmount: round2(sgstAmount),
      igstAmount: round2(igstAmount),
      taxAmount: round2(taxAmount),
      lineTotal: round2(lineTotal)
    };
  });

  const subTotal = round2(computedItems.reduce((s, i) => s + (i.qty * i.rate), 0));
  const itemDiscountTotal = round2(computedItems.reduce((s, i) => s + i.discountAmount, 0));
  let overallDiscAmt = toNumber(overallDiscountAmount);
  const overallDiscPct = toNumber(overallDiscountPercent);
  const taxableBeforeOverall = round2(computedItems.reduce((s, i) => s + i.taxableAmount, 0));
  if (!overallDiscAmt && overallDiscPct) overallDiscAmt = (taxableBeforeOverall * overallDiscPct) / 100;
  overallDiscAmt = round2(overallDiscAmt);
  if (overallDiscAmt > taxableBeforeOverall) throw new AppError('Overall discount exceeds taxable amount');

  // distribute overall discount proportionally across taxable amounts
  let adjustedItems = computedItems;
  if (overallDiscAmt > 0 && taxableBeforeOverall > 0) {
    let remaining = overallDiscAmt;
    adjustedItems = computedItems.map((item, index) => {
      const share = index === computedItems.length - 1
        ? remaining
        : round2((item.taxableAmount / taxableBeforeOverall) * overallDiscAmt);
      remaining = round2(remaining - share);
      const taxableAmount = round2(Math.max(0, item.taxableAmount - share));
      const taxAmount = round2((taxableAmount * item.gstPercent) / 100);
      const cgstAmount = interState ? 0 : round2(taxAmount / 2);
      const sgstAmount = interState ? 0 : round2(taxAmount - cgstAmount);
      const igstAmount = interState ? taxAmount : 0;
      const lineTotal = round2(taxableAmount + taxAmount);
      return { ...item, taxableAmount, taxAmount, cgstAmount, sgstAmount, igstAmount, lineTotal, discountAmount: round2(item.discountAmount + share) };
    });
  }

  const taxableAmount = round2(adjustedItems.reduce((s, i) => s + i.taxableAmount, 0));
  const cgstTotal = round2(adjustedItems.reduce((s, i) => s + i.cgstAmount, 0));
  const sgstTotal = round2(adjustedItems.reduce((s, i) => s + i.sgstAmount, 0));
  const igstTotal = round2(adjustedItems.reduce((s, i) => s + i.igstAmount, 0));
  const taxTotal = round2(cgstTotal + sgstTotal + igstTotal);
  const rawGrand = round2(taxableAmount + taxTotal);
  const grandTotal = round2(Math.round(rawGrand));
  const roundOff = round2(grandTotal - rawGrand);

  return {
    items: adjustedItems,
    subTotal,
    itemDiscountTotal: round2(itemDiscountTotal + overallDiscAmt),
    overallDiscountPercent: round2(overallDiscPct),
    overallDiscountAmount: overallDiscAmt,
    taxableAmount,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    roundOff,
    grandTotal,
    isInterState: interState,
    taxMode: mode
  };
};

export const nextInvoiceNumber = async (settings, session) => {
  const year = new Date().getFullYear();
  const prefix = settings.invoice?.prefix || 'MTS';
  const regex = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  const last = await Invoice.findOne({ invoiceNumber: { $regex: regex } }).sort({ createdAt: -1 }).session(session);
  let next = 1;
  if (last) {
    const m = last.invoiceNumber.match(/(\d+)$/);
    if (m) next = Number(m[1]) + 1;
  }
  if (settings.invoice?.nextNumber && settings.invoice.nextNumber > next) next = settings.invoice.nextNumber;
  let candidate;
  while (true) {
    candidate = `${prefix}-${year}-${String(next).padStart(4, '0')}`;
    const exists = await Invoice.findOne({ invoiceNumber: candidate }).session(session);
    if (!exists) break;
    next++;
  }
  // update counter (best-effort; uniqueness is enforced by check + unique index)
  await Invoice.db.model('CompanySettings').updateOne(
    { _id: settings._id },
    { $set: { 'invoice.nextNumber': next + 1 } },
    { session }
  );
  return candidate;
};
