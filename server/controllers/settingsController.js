import { asyncHandler, ok } from '../utils/http.js';
import { getSettings, getCompanySnapshot } from '../services/settingsService.js';
import CompanySettings from '../models/CompanySettings.js';
import Customer from '../models/Customer.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Invoice from '../models/Invoice.js';
import Expense from '../models/Expense.js';
import Payment from '../models/Payment.js';

export const getCompanySettings = asyncHandler(async (req, res) => {
  const settings = await getSettings();
  ok(res, settings);
});

export const updateCompanySettings = asyncHandler(async (req, res) => {
  const settings = await getSettings();
  const allowed = ['companyName','founderName','logoUrl','addressLine1','addressLine2','district','state','pincode','phone1','phone2','email','gstin','stateCode','bank','invoice','allowNegativeStock'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if (typeof req.body[key] === 'object' && !Array.isArray(req.body[key]) && settings[key]) {
        settings[key] = { ...(settings[key].toObject ? settings[key].toObject() : settings[key]), ...req.body[key] };
      } else {
        settings[key] = req.body[key];
      }
    }
  }
  await settings.save();
  ok(res, settings, 'Settings updated');
});

export const backupData = asyncHandler(async (req, res) => {
  const [settings, customers, categories, products, invoices, payments, expenses] = await Promise.all([
    CompanySettings.findOne(),
    Customer.find(),
    Category.find(),
    Product.find(),
    Invoice.find(),
    Payment.find(),
    Expense.find()
  ]);
  ok(res, { exportedAt: new Date().toISOString(), settings, customers, categories, products, invoices, payments, expenses });
});
