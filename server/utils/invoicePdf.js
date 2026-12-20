import PDFDocument from 'pdfkit';
import dayjs from 'dayjs';
import { amountToWords, money } from '../utils/helpers.js';

export const generateInvoicePdf = (invoice, res) => {
  const doc = new PDFDocument({ size: 'A4', margin: 36 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${invoice.invoiceNumber}.pdf"`);
  doc.pipe(res);

  const c = invoice.companySnapshot || {};
  const cust = invoice.customerSnapshot || {};
  const pageWidth = doc.page.width - 72;
  const left = 36;

  // Logo
  let titleX = left;
  if (c.logoUrl && typeof c.logoUrl === 'string' && c.logoUrl.startsWith('data:image')) {
    try {
      const base64 = c.logoUrl.split(',')[1];
      const buf = Buffer.from(base64, 'base64');
      doc.image(buf, left, 32, { fit: [50, 50] });
      titleX = left + 58;
    } catch {}
  }

  doc.fillColor('#14532d').fontSize(20).font('Helvetica-Bold').text(c.companyName || 'M TECH SOLAR', titleX, 36, { width: 320 });
  doc.fillColor('#374151').fontSize(9).font('Helvetica');
  const addr = [c.addressLine1, c.addressLine2, [c.district, c.state, c.pincode].filter(Boolean).join(' - ')].filter(Boolean).join('\n');
  doc.text(addr, titleX, 60, { width: 320 });
  doc.text(`Phone: ${[c.phone1, c.phone2].filter(Boolean).join(' / ')}`, titleX, doc.y + 2, { width: 320 });
  doc.text(`Email: ${c.email || ''}`, titleX, doc.y + 2, { width: 320 });
  if (c.gstin) doc.text(`GSTIN: ${c.gstin}`, titleX, doc.y + 2, { width: 320 });

  doc.roundedRect(400, 36, 160, 74, 6).stroke('#bbf7d0');
  doc.fillColor('#166534').font('Helvetica-Bold').fontSize(16).text('TAX INVOICE', 400, 44, { width: 160, align: 'center' });
  doc.fillColor('#374151').font('Helvetica').fontSize(9);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, 410, 68, { width: 140 });
  doc.text(`Date: ${dayjs(invoice.invoiceDate).format('DD/MM/YYYY')}`, 410, 82, { width: 140 });
  doc.text(`Status: ${(invoice.paymentStatus || '').replace('_',' ')}`, 410, 96, { width: 140 });

  doc.moveTo(left, 130).lineTo(left + pageWidth, 130).strokeColor('#d1d5db').stroke();

  const topY = 140;
  doc.fillColor('#166534').font('Helvetica-Bold').fontSize(10).text('Bill To', left, topY);
  doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10).text(cust.name || 'Walk-in Customer', left, topY + 14);
  doc.font('Helvetica').fontSize(9).fillColor('#374151');
  const custLines = [cust.address, [cust.city, cust.district, cust.state, cust.pincode].filter(Boolean).join(', '), cust.mobile ? `Mobile: ${cust.mobile}` : '', cust.gstin ? `GSTIN: ${cust.gstin}` : '', cust.state ? `State: ${cust.state}${cust.stateCode ? ' ('+cust.stateCode+')' : ''}` : ''].filter(Boolean);
  doc.text(custLines.join('\n'), left, topY + 28, { width: 280 });

  doc.fillColor('#166534').font('Helvetica-Bold').fontSize(10).text('Invoice Details', 340, topY);
  doc.font('Helvetica').fontSize(9).fillColor('#374151');
  const meta = [
    `Due Date: ${invoice.dueDate ? dayjs(invoice.dueDate).format('DD/MM/YYYY') : '-'}`,
    `Tax Mode: ${invoice.taxMode === 'INCLUSIVE' ? 'Tax Inclusive' : 'Tax Exclusive'}`,
    `Supply: ${invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}`,
    `Payment: ${(invoice.paymentStatus || '').replace('_',' ')}`
  ];
  doc.text(meta.join('\n'), 340, topY + 14, { width: 220 });

  let y = 230;
  const drawRow = (row, isHeader=false, isTotal=false) => {
    const h = isHeader ? 20 : 18;
    if (y > 740) { doc.addPage(); y = 40; }
    if (isHeader) { doc.rect(left, y, pageWidth, h).fill('#ecfdf5'); }
    if (isTotal) { doc.rect(left, y, pageWidth, h).fill('#f9fafb'); }
    doc.fillColor('#111827').font(isHeader || isTotal ? 'Helvetica-Bold' : 'Helvetica').fontSize(8);
    const xs = [left+2, 62, 232, 272, 307, 352, 397, 447, 502];
    const ws = [20, 166, 36, 31, 41, 41, 46, 51, 56];
    row.forEach((cell, i) => {
      doc.text(String(cell ?? ''), xs[i], y + 5, { width: ws[i], align: i >= 2 ? 'right' : 'left', lineBreak: false });
    });
    doc.strokeColor('#e5e7eb').moveTo(left, y + h).lineTo(left + pageWidth, y + h).stroke();
    y += h;
  };

  drawRow(['#','Product / Description','HSN','Qty','Rate','Disc.','Taxable','GST','Amount'], true);
  invoice.items.forEach((it, idx) => {
    const gstLabel = invoice.isInterState ? `IGST ${it.igstPercent}%` : `C/S ${it.cgstPercent}%`;
    drawRow([idx+1, it.name, it.hsnCode || '-', it.qty, money(it.rate), money(it.discountAmount), money(it.taxableAmount), gstLabel, money(it.lineTotal)]);
  });

  if (y > 620) { doc.addPage(); y = 40; }
  y += 8;
  const sumX = 360;
  const sumW = 200;
  const sumLine = (label, value, bold=false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 9).fillColor('#111827');
    doc.text(label, sumX, y, { width: 110, align: 'left' });
    doc.text(value, sumX + 110, y, { width: 90, align: 'right' });
    y += bold ? 16 : 14;
  };
  sumLine('Subtotal', `Rs. ${money(invoice.subTotal)}`);
  sumLine('Discount', `Rs. ${money(invoice.itemDiscountTotal)}`);
  sumLine('Taxable Amount', `Rs. ${money(invoice.taxableAmount)}`);
  if (invoice.isInterState) sumLine('IGST', `Rs. ${money(invoice.igstTotal)}`);
  else { sumLine('CGST', `Rs. ${money(invoice.cgstTotal)}`); sumLine('SGST', `Rs. ${money(invoice.sgstTotal)}`); }
  sumLine('Round Off', `Rs. ${money(invoice.roundOff)}`);
  doc.moveTo(sumX, y).lineTo(sumX + sumW, y).strokeColor('#d1d5db').stroke(); y += 4;
  sumLine('Grand Total', `Rs. ${money(invoice.grandTotal)}`, true);

  y += 6;
  if (y > 700) { doc.addPage(); y = 40; }
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#166534').text('Amount in Words:', left, y);
  doc.font('Helvetica').fillColor('#374151').text(amountToWords(invoice.grandTotal), left + 95, y, { width: 240 });
  y += 24;
  doc.font('Helvetica-Bold').fillColor('#166534').text('Payment Details:', left, y);
  doc.font('Helvetica').fillColor('#374151');
  doc.text(`Received: Rs. ${money(invoice.amountPaid)}    Balance: Rs. ${money(invoice.balanceAmount)}`, left + 95, y);
  y += 26;

  if (y > 680) { doc.addPage(); y = 40; }
  const bank = c.bank || {};
  if (bank.bankName || bank.accountNumber || bank.upiId) {
    doc.font('Helvetica-Bold').fillColor('#166534').text('Bank Details:', left, y);
    doc.font('Helvetica').fillColor('#374151').text([
      bank.accountName && `A/C Name: ${bank.accountName}`,
      bank.bankName && `Bank: ${bank.bankName}`,
      bank.accountNumber && `A/C No: ${bank.accountNumber}`,
      bank.ifsc && `IFSC: ${bank.ifsc}`,
      bank.branch && `Branch: ${bank.branch}`,
      bank.upiId && `UPI: ${bank.upiId}`
    ].filter(Boolean).join('  |  '), left + 95, y, { width: 420 });
    y += 24;
  }

  doc.font('Helvetica-Bold').fillColor('#166534').text('Terms & Conditions:', left, y);
  doc.font('Helvetica').fillColor('#374151').text(invoice.terms || c.invoice?.defaultTerms || '', left + 110, y, { width: 410 });
  y = doc.y + 30;
  if (y > 740) { doc.addPage(); y = 60; }

  doc.font('Helvetica').fillColor('#374151').text('Customer Signature', left, y + 30);
  doc.text(`For ${c.companyName || 'M TECH SOLAR'}`, 400, y, { width: 160, align: 'right' });
  doc.text('Authorized Signatory', 400, y + 30, { width: 160, align: 'right' });
  doc.fontSize(8).fillColor('#6b7280').text(c.invoice?.footerText || 'This is a computer generated invoice.', left, 800, { width: pageWidth, align: 'center' });
  doc.end();
};
