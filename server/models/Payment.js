import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
  paymentDate: { type: Date, default: Date.now },
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: ['CASH', 'UPI', 'GPAY', 'PHONEPE', 'BANK_TRANSFER', 'CARD', 'OTHER'], default: 'CASH' },
  reference: { type: String, default: '' },
  notes: { type: String, default: '' },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  type: { type: String, enum: ['PAYMENT', 'REFUND'], default: 'PAYMENT' }
}, { timestamps: true });

paymentSchema.index({ paymentDate: -1 });

export default mongoose.model('Payment', paymentSchema);
