import mongoose from 'mongoose';
import { asyncHandler, ok, AppError } from '../utils/http.js';
import CompanySettings from '../models/CompanySettings.js';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Invoice from '../models/Invoice.js';
import Payment from '../models/Payment.js';
import Expense from '../models/Expense.js';
import StockTransaction from '../models/StockTransaction.js';

export const restoreBackup = asyncHandler(async (req, res) => {
  const backup = req.body;
  if (!backup || typeof backup !== 'object' || !backup.exportedAt) {
    throw new AppError('Invalid backup file');
  }
  // basic validation
  const arraysOk = ['customers','categories','products','invoices','payments','expenses'].every(k => backup[k] === undefined || Array.isArray(backup[k]));
  if (!arraysOk) throw new AppError('Invalid backup structure');

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // clear existing data (except users) - admin only endpoint anyway
    await Promise.all([
      Payment.deleteMany({}, { session }),
      StockTransaction.deleteMany({}, { session }),
      Invoice.deleteMany({}, { session }),
      Expense.deleteMany({}, { session }),
      Product.deleteMany({}, { session }),
      Category.deleteMany({}, { session }),
      Customer.deleteMany({}, { session }),
    ]);
    if (backup.settings) {
      await CompanySettings.deleteMany({}, { session });
      const s = { ...backup.settings }; delete s._id;
      await CompanySettings.create([s], { session });
    }
    if (Array.isArray(backup.customers) && backup.customers.length) await Customer.insertMany(backup.customers, { session, ordered: false });
    if (Array.isArray(backup.categories) && backup.categories.length) await Category.insertMany(backup.categories, { session, ordered: false });
    if (Array.isArray(backup.products) && backup.products.length) await Product.insertMany(backup.products, { session, ordered: false });
    if (Array.isArray(backup.invoices) && backup.invoices.length) await Invoice.insertMany(backup.invoices, { session, ordered: false });
    if (Array.isArray(backup.payments) && backup.payments.length) await Payment.insertMany(backup.payments, { session, ordered: false });
    if (Array.isArray(backup.expenses) && backup.expenses.length) await Expense.insertMany(backup.expenses, { session, ordered: false });
    await session.commitTransaction();
    ok(res, { restored: true }, 'Backup restored successfully');
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally { session.endSession(); }
});
