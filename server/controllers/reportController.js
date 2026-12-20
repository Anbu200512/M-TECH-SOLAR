import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Expense from '../models/Expense.js';
import { asyncHandler, ok } from '../utils/http.js';
import dayjs from 'dayjs';

const rangeFromQuery = (q) => {
  const { range, from, to } = q;
  const now = dayjs();
  let start, end;
  if (range === 'today') { start = now.startOf('day'); end = now.endOf('day'); }
  else if (range === 'week') { start = now.startOf('week'); end = now.endOf('week'); }
  else if (range === 'month') { start = now.startOf('month'); end = now.endOf('month'); }
  else if (range === 'year') { start = now.startOf('year'); end = now.endOf('year'); }
  else if (from || to) {
    start = from ? dayjs(from).startOf('day') : dayjs('2000-01-01');
    end = to ? dayjs(to).endOf('day') : now.endOf('day');
  } else {
    start = now.startOf('month'); end = now.endOf('month');
  }
  return { start: start.toDate(), end: end.toDate() };
};

export const dashboard = asyncHandler(async (req, res) => {
  const { start, end } = rangeFromQuery(req.query);
  const match = { status: { $ne: 'CANCELLED' }, invoiceDate: { $gte: start, $lte: end } };
  const allMatch = { status: { $ne: 'CANCELLED' } };

  const [salesAgg, countInv, totalCustomers, pendingAgg, expensesAgg, monthSales, recentInvoices, recentPayments, topProducts, pendingInvoices, dailySales] = await Promise.all([
    Invoice.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$grandTotal' }, paid: { $sum: '$amountPaid' }, balance: { $sum: '$balanceAmount' } } }]),
    Invoice.countDocuments(match),
    Customer.countDocuments({ isActive: true }),
    Invoice.aggregate([{ $match: { ...allMatch, balanceAmount: { $gt: 0 } } }, { $group: { _id: null, total: { $sum: '$balanceAmount' }, count: { $sum: 1 } } }]),
    Expense.aggregate([{ $match: { date: { $gte: start, $lte: end } } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Invoice.aggregate([
      { $match: { status: { $ne: 'CANCELLED' }, invoiceDate: { $gte: dayjs().startOf('year').toDate(), $lte: dayjs().endOf('year').toDate() } } },
      { $group: { _id: { $month: '$invoiceDate' }, sales: { $sum: '$grandTotal' }, collected: { $sum: '$amountPaid' } } },
      { $sort: { '_id': 1 } }
    ]),
    Invoice.find({ status: { $ne: 'CANCELLED' } }).sort({ createdAt: -1 }).limit(8).select('invoiceNumber invoiceDate customerSnapshot grandTotal paymentStatus balanceAmount'),
    Payment.find().sort({ createdAt: -1 }).limit(8).populate('invoice', 'invoiceNumber customerSnapshot').populate('recordedBy', 'name'),
    Invoice.aggregate([
      { $match: { status: 'FINALIZED', invoiceDate: { $gte: start, $lte: end } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.name', qty: { $sum: '$items.qty' }, amount: { $sum: '$items.lineTotal' } } },
      { $sort: { amount: -1 } },
      { $limit: 5 }
    ]),
    Invoice.find({ status: { $ne: 'CANCELLED' }, balanceAmount: { $gt: 0 } }).sort({ invoiceDate: -1 }).limit(8).select('invoiceNumber invoiceDate customerSnapshot grandTotal balanceAmount paymentStatus dueDate'),
    Invoice.aggregate([
      { $match: { status: { $ne: 'CANCELLED' }, invoiceDate: { $gte: dayjs().subtract(13, 'day').startOf('day').toDate(), $lte: dayjs().endOf('day').toDate() } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$invoiceDate' } }, sales: { $sum: '$grandTotal' } } },
      { $sort: { '_id': 1 } }
    ])
  ]);

  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthlySales = monthNames.map((name, i) => {
    const found = monthSales.find(m => m._id === i + 1);
    return { month: name, sales: found?.sales || 0, collected: found?.collected || 0 };
  });

  ok(res, {
    cards: {
      totalSales: salesAgg[0]?.total || 0,
      totalInvoices: countInv,
      totalCustomers,
      monthlyRevenue: salesAgg[0]?.total || 0,
      collected: salesAgg[0]?.paid || 0,
      pendingAmount: pendingAgg[0]?.total || 0,
      pendingCount: pendingAgg[0]?.count || 0,
      totalExpenses: expensesAgg[0]?.total || 0
    },
    monthlySales,
    dailySales: dailySales.map(d => ({ date: d._id, sales: d.sales })),
    recentInvoices,
    recentPayments,
    pendingInvoices,
    topProducts: topProducts.map(p => ({ name: p._id, qty: p.qty, amount: p.amount }))
  });
});

export const salesReport = asyncHandler(async (req, res) => {
  const { start, end } = rangeFromQuery(req.query);
  const match = { status: { $ne: 'CANCELLED' }, invoiceDate: { $gte: start, $lte: end } };
  const [summary, invoices] = await Promise.all([
    Invoice.aggregate([{ $match: match }, { $group: { _id: null, totalSales: { $sum: '$grandTotal' }, totalCollected: { $sum: '$amountPaid' }, totalPending: { $sum: '$balanceAmount' }, totalDiscount: { $sum: '$itemDiscountTotal' }, totalTax: { $sum: '$taxTotal' }, count: { $sum: 1 } } }]),
    Invoice.find(match).sort({ invoiceDate: -1 }).select('invoiceNumber invoiceDate customerSnapshot grandTotal amountPaid balanceAmount paymentStatus taxTotal itemDiscountTotal')
  ]);
  ok(res, { summary: summary[0] || { totalSales:0,totalCollected:0,totalPending:0,totalDiscount:0,totalTax:0,count:0 }, invoices, start, end });
});

export const gstReport = asyncHandler(async (req, res) => {
  const { start, end } = rangeFromQuery(req.query);
  const match = { status: 'FINALIZED', invoiceDate: { $gte: start, $lte: end } };
  const [summary, rows] = await Promise.all([
    Invoice.aggregate([{ $match: match }, { $group: { _id: null, taxable: { $sum: '$taxableAmount' }, cgst: { $sum: '$cgstTotal' }, sgst: { $sum: '$sgstTotal' }, igst: { $sum: '$igstTotal' }, totalTax: { $sum: '$taxTotal' }, grandTotal: { $sum: '$grandTotal' } } }]),
    Invoice.find(match).sort({ invoiceDate: -1 }).select('invoiceNumber invoiceDate customerSnapshot taxableAmount cgstTotal sgstTotal igstTotal taxTotal grandTotal isInterState')
  ]);
  ok(res, { summary: summary[0] || { taxable:0,cgst:0,sgst:0,igst:0,totalTax:0,grandTotal:0 }, rows, start, end });
});

export const outstandingReport = asyncHandler(async (req, res) => {
  const items = await Invoice.find({ status: { $ne: 'CANCELLED' }, balanceAmount: { $gt: 0 } }).sort({ invoiceDate: -1 }).select('invoiceNumber invoiceDate dueDate customerSnapshot grandTotal amountPaid balanceAmount paymentStatus');
  const total = items.reduce((s, i) => s + i.balanceAmount, 0);
  ok(res, { items, total });
});

export const productSalesReport = asyncHandler(async (req, res) => {
  const { start, end } = rangeFromQuery(req.query);
  const rows = await Invoice.aggregate([
    { $match: { status: 'FINALIZED', invoiceDate: { $gte: start, $lte: end } } },
    { $unwind: '$items' },
    { $group: { _id: { name: '$items.name', hsn: '$items.hsnCode' }, qty: { $sum: '$items.qty' }, taxable: { $sum: '$items.taxableAmount' }, tax: { $sum: '$items.taxAmount' }, total: { $sum: '$items.lineTotal' } } },
    { $sort: { total: -1 } }
  ]);
  ok(res, { rows: rows.map(r => ({ name: r._id.name, hsnCode: r._id.hsn, ...r, _id: undefined })), start, end });
});

export const expenseReport = asyncHandler(async (req, res) => {
  const { start, end } = rangeFromQuery(req.query);
  const match = { date: { $gte: start, $lte: end } };
  const [summary, byCategory, items] = await Promise.all([
    Expense.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Expense.aggregate([{ $match: match }, { $group: { _id: '$category', total: { $sum: '$amount' } } }, { $sort: { total: -1 } }]),
    Expense.find(match).sort({ date: -1 })
  ]);
  ok(res, { summary: summary[0] || { total: 0, count: 0 }, byCategory, items, start, end });
});
