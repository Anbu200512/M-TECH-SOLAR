import mongoose from 'mongoose';

const companySettingsSchema = new mongoose.Schema({
  companyName: { type: String, default: 'M TECH SOLAR' },
  founderName: { type: String, default: 'Rajesh K' },
  logoUrl: { type: String, default: '' },
  addressLine1: { type: String, default: 'No. 2, Thiruvannamalai Main Road' },
  addressLine2: { type: String, default: 'Behind Jio Showroom, Kandachipuram' },
  district: { type: String, default: 'Villupuram District' },
  state: { type: String, default: 'Tamil Nadu' },
  pincode: { type: String, default: '605701' },
  phone1: { type: String, default: '+91 8870309372' },
  phone2: { type: String, default: '+91 9659249372' },
  email: { type: String, default: 'mtechsolarh32@gmail.com' },
  gstin: { type: String, default: '' },
  stateCode: { type: String, default: '33' },
  bank: {
    accountName: { type: String, default: '' },
    bankName: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    ifsc: { type: String, default: '' },
    branch: { type: String, default: '' },
    upiId: { type: String, default: '' }
  },
  invoice: {
    prefix: { type: String, default: 'MTS' },
    nextNumber: { type: Number, default: 1 },
    defaultPaymentTerms: { type: String, default: 'Due on receipt' },
    defaultNotes: { type: String, default: 'Thank you for your business.' },
    defaultTerms: { type: String, default: 'Goods once sold will not be taken back. Warranty as per manufacturer terms.' },
    taxMode: { type: String, enum: ['EXCLUSIVE', 'INCLUSIVE'], default: 'EXCLUSIVE' },
    footerText: { type: String, default: 'This is a computer generated invoice.' }
  },
  allowNegativeStock: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('CompanySettings', companySettingsSchema);
