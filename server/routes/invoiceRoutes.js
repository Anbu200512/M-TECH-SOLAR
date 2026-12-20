import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listInvoices, getInvoice, createInvoice, updateInvoice, finalizeInvoice, cancelInvoice, invoiceValidator } from '../controllers/invoiceController.js';
import { downloadInvoicePdf } from '../controllers/invoicePdfController.js';

const router = Router();
router.use(protect);
router.get('/', listInvoices);
router.post('/', invoiceValidator, validate, createInvoice);
router.get('/:id', getInvoice);
router.get('/:id/pdf', downloadInvoicePdf);
router.put('/:id', invoiceValidator, validate, updateInvoice);
router.post('/:id/finalize', finalizeInvoice);
router.post('/:id/cancel', authorize('ADMIN'), cancelInvoice);
export default router;
