import PDFDocument from 'pdfkit';
import dayjs from 'dayjs';
import { amountToWords, money } from '../utils/helpers.js';
import Invoice from '../models/Invoice.js';
import { asyncHandler, AppError } from '../utils/http.js';
import { generateInvoicePdf } from '../utils/invoicePdf.js';

export const downloadInvoicePdf = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id);
  if (!invoice) throw new AppError('Invoice not found', 404);
  generateInvoicePdf(invoice, res);
});
