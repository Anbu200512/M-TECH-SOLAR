import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  sku: { type: String, trim: true, default: '' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  categoryName: { type: String, default: '' },
  brand: { type: String, default: '' },
  modelNumber: { type: String, default: '' },
  hsnCode: { type: String, default: '' },
  description: { type: String, default: '' },
  purchasePrice: { type: Number, default: 0, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  gstPercent: { type: Number, default: 0, min: 0 },
  stockQty: { type: Number, default: 0 },
  minStockLevel: { type: Number, default: 0, min: 0 },
  unit: { type: String, default: 'Piece' },
  warrantyPeriod: { type: String, default: '' },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });

productSchema.index({ name: 'text', sku: 'text', brand: 'text', modelNumber: 'text' });
productSchema.index({ category: 1 });

export default mongoose.model('Product', productSchema);
