import CompanySettings from '../models/CompanySettings.js';

export const getSettings = async () => {
  let settings = await CompanySettings.findOne();
  if (!settings) settings = await CompanySettings.create({});
  return settings;
};

export const getCompanySnapshot = (settings) => ({
  companyName: settings.companyName,
  founderName: settings.founderName,
  logoUrl: settings.logoUrl,
  addressLine1: settings.addressLine1,
  addressLine2: settings.addressLine2,
  district: settings.district,
  state: settings.state,
  pincode: settings.pincode,
  phone1: settings.phone1,
  phone2: settings.phone2,
  email: settings.email,
  gstin: settings.gstin,
  stateCode: settings.stateCode,
  bank: settings.bank?.toObject ? settings.bank.toObject() : settings.bank,
  invoice: settings.invoice?.toObject ? settings.invoice.toObject() : settings.invoice
});
