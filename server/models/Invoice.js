import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  name: { type: String, required: true },
  hsnCode: { type: String, default: '' },
  unit: { type: String, default: 'Piece' },
  qty: { type: Number, required: true, min: 0 },
  rate: { type: Number, required: true, min: 0 },
  discountPercent: { type: Number, default: 0, min: 0 },
  discountAmount: { type: Number, default: 0, min: 0 },
  taxableAmount: { type: Number, default: 0, min: 0 },
  gstPercent: { type: Number, default: 0, min: 0 },
  cgstPercent: { type: Number, default: 0, min: 0 },
  sgstPercent: { type: Number, default: 0, min: 0 },
  igstPercent: { type: Number, default: 0, min: 0 },
  cgstAmount: { type: Number, default: 0, min: 0 },
  sgstAmount: { type: Number, default: 0, min: 0 },
  igstAmount: { type: Number, default: 0, min: 0 },
  taxAmount: { type: Number, default: 0, min: 0 },
  lineTotal: { type: Number, default: 0, min: 0 }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true, index: true },
  invoiceDate: { type: Date, default: Date.now },
  dueDate: { type: Date, default: null },
  status: { type: String, enum: ['DRAFT', 'FINALIZED', 'CANCELLED'], default: 'DRAFT' },
  paymentStatus: { type: String, enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'], default: 'UNPAID' },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
  customerSnapshot: {
    name: { type: String, default: 'Walk-in Customer' },
    mobile: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    gstin: { type: String, default: '' },
    stateCode: { type: String, default: '' },
    customerType: { type: String, default: 'INDIVIDUAL' }
  },
  companySnapshot: { type: Object, default: {} },
  items: [invoiceItemSchema],
  subTotal: { type: Number, default: 0 },
  itemDiscountTotal: { type: Number, default: 0 },
  overallDiscountPercent: { type: Number, default: 0 },
  overallDiscountAmount: { type: Number, default: 0 },
  taxableAmount: { type: Number, default: 0 },
  cgstTotal: { type: Number, default: 0 },
  sgstTotal: { type: Number, default: 0 },
  igstTotal: { type: Number, default: 0 },
  taxTotal: { type: Number, default: 0 },
  roundOff: { type: Number, default: 0 },
  grandTotal: { type: Number, default: 0 },
  amountPaid: { type: Number, default: 0 },
  balanceAmount: { type: Number, default: 0 },
  notes: { type: String, default: '' },
  terms: { type: String, default: '' },
  taxMode: { type: String, enum: ['EXCLUSIVE', 'INCLUSIVE'], default: 'EXCLUSIVE' },
  isInterState: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cancelledAt: Date,
  cancelReason: { type: String, default: '' }
}, { timestamps: true });

invoiceSchema.index({ createdAt: -1 });
invoiceSchema.index({ 'customerSnapshot.name': 1 });
invoiceSchema.index({ 'customerSnapshot.mobile': 1 });

export default mongoose.model('Invoice', invoiceSchema);
