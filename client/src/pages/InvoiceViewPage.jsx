import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, Printer, ArrowLeft, IndianRupee } from 'lucide-react';
import api from '../services/api';
import { fmtMoney, fmtDate, paymentBadge, statusLabel } from '../utils/format';
import Modal from '../components/Modal';

export default function InvoiceViewPage() {
  const { id } = useParams();
  const [inv, setInv] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount:'', method:'CASH', paymentDate: new Date().toISOString().slice(0,10), reference:'', notes:'' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/invoices/${id}`);
      setInv(data.data.invoice);
      setPayments(data.data.payments || []);
    } catch { toast.error('Failed to load invoice'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const downloadPdf = async () => {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a'); a.href = url; a.download = `${inv.invoiceNumber}.pdf`; a.click(); window.URL.revokeObjectURL(url);
  };
  const printPdf = async () => {
    const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const w = window.open(url); if (w) w.onload = () => w.print();
  };
  const recordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/payments', { invoiceId: id, amount: Number(payForm.amount), method: payForm.method, paymentDate: payForm.paymentDate, reference: payForm.reference, notes: payForm.notes });
      toast.success('Payment recorded');
      setPayOpen(false);
      setPayForm({ amount:'', method:'CASH', paymentDate: new Date().toISOString().slice(0,10), reference:'', notes:'' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to record payment'); }
  };

  if (loading) return <div className="py-10 text-center text-gray-500">Loading invoice...</div>;
  if (!inv) return <div className="py-10 text-center text-gray-500">Invoice not found.</div>;

  const c = inv.companySnapshot || {};
  const cust = inv.customerSnapshot || {};

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/invoices" className="p-2 rounded-lg hover:bg-gray-100 shrink-0"><ArrowLeft size={18} /></Link>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-800 break-all">{inv.invoiceNumber}</h1>
            <p className="text-sm text-gray-500">Invoice details and payment history</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {inv.status === 'DRAFT' && <Link to={`/billing/edit/${inv._id}`} className="btn-secondary">Edit Draft</Link>}
          {inv.status === 'FINALIZED' && inv.balanceAmount > 0 && <button className="btn-primary" onClick={()=>{ setPayOpen(true); setPayForm(f=>({...f, amount: inv.balanceAmount})); }}><IndianRupee size={16}/> Record Payment</button>}
          <button className="btn-secondary" onClick={downloadPdf}><Download size={16}/> Download PDF</button>
          <button className="btn-secondary" onClick={printPdf}><Printer size={16}/> Print</button>
        </div>
      </div>

      <div className="card p-6 print-area">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 border-b pb-5">
          <div>
            <div className="flex items-center gap-3">
              {c.logoUrl ? <img src={c.logoUrl} alt="logo" className="h-12 w-12 object-contain" /> : <div className="h-12 w-12 rounded-lg bg-brand-800 text-white flex items-center justify-center font-bold">MT</div>}
              <div>
                <h2 className="text-2xl font-bold text-brand-900">{c.companyName || 'M TECH SOLAR'}</h2>
                <p className="text-sm text-gray-500">Solar Products & Solutions</p>
              </div>
            </div>
            <div className="text-sm text-gray-600 mt-3 whitespace-pre-line">{[c.addressLine1, c.addressLine2, [c.district, c.state, c.pincode].filter(Boolean).join(' - ')].filter(Boolean).join('\n')}</div>
            <div className="text-sm text-gray-600 mt-1">Phone: {[c.phone1, c.phone2].filter(Boolean).join(' / ')}</div>
            <div className="text-sm text-gray-600">Email: {c.email}</div>
            {c.gstin && <div className="text-sm text-gray-600">GSTIN: {c.gstin}</div>}
          </div>
          <div className="md:text-right">
            <div className="inline-block px-4 py-2 rounded-lg bg-brand-50 text-brand-800 font-bold text-lg border border-brand-100">TAX INVOICE</div>
            <div className="mt-3 text-sm space-y-1">
              <div><span className="text-gray-500">Invoice No:</span> <span className="font-semibold">{inv.invoiceNumber}</span></div>
              <div><span className="text-gray-500">Date:</span> <span className="font-medium">{fmtDate(inv.invoiceDate)}</span></div>
              {inv.dueDate && <div><span className="text-gray-500">Due Date:</span> <span className="font-medium">{fmtDate(inv.dueDate)}</span></div>}
              <div><span className="text-gray-500">Status:</span> <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${paymentBadge(inv.paymentStatus)}`}>{statusLabel(inv.paymentStatus)}</span></div>
              {inv.status !== 'FINALIZED' && <div><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${paymentBadge(inv.status)}`}>{inv.status}</span></div>}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-5 border-b">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Bill To</h3>
            <div className="font-semibold text-gray-800">{cust.name || 'Walk-in Customer'}</div>
            <div className="text-sm text-gray-600 whitespace-pre-line">{[cust.address, [cust.city, cust.district, cust.state, cust.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n')}</div>
            {cust.mobile && <div className="text-sm text-gray-600">Mobile: {cust.mobile}</div>}
            {cust.gstin && <div className="text-sm text-gray-600">GSTIN: {cust.gstin}</div>}
          </div>
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Invoice Info</h3>
            <div className="text-sm text-gray-700 space-y-1">
              <div>Supply: <span className="font-medium">{inv.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</span></div>
              <div>Tax Mode: <span className="font-medium">{inv.taxMode === 'INCLUSIVE' ? 'Tax Inclusive' : 'Tax Exclusive'}</span></div>
              <div>Created By: <span className="font-medium">{inv.createdBy?.name || '-'}</span></div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto py-4">
          <table className="min-w-full">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="table-th">#</th>
                <th className="table-th">Product</th>
                <th className="table-th">HSN</th>
                <th className="table-th">Qty</th>
                <th className="table-th">Rate</th>
                <th className="table-th">Disc</th>
                <th className="table-th">Taxable</th>
                <th className="table-th">GST</th>
                <th className="table-th">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {inv.items.map((it, i) => (
                <tr key={i}>
                  <td className="table-td">{i+1}</td>
                  <td className="table-td">{it.name}<div className="text-xs text-gray-400">{it.unit}</div></td>
                  <td className="table-td">{it.hsnCode || '-'}</td>
                  <td className="table-td">{it.qty}</td>
                  <td className="table-td">{fmtMoney(it.rate)}</td>
                  <td className="table-td">{fmtMoney(it.discountAmount)}</td>
                  <td className="table-td">{fmtMoney(it.taxableAmount)}</td>
                  <td className="table-td">{inv.isInterState ? `IGST ${it.igstPercent}%` : `CGST ${it.cgstPercent}% + SGST ${it.sgstPercent}%`}<div className="text-xs text-gray-400">{fmtMoney(it.taxAmount)}</div></td>
                  <td className="table-td font-semibold">{fmtMoney(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t pt-5">
          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-2">Amount in Words</h3>
            <p className="text-sm text-gray-600 mb-4">{/* simple client fallback */}Rupees {Number(inv.grandTotal || 0).toLocaleString('en-IN', {minimumFractionDigits:2})} Only</p>
            {inv.notes && <><h3 className="text-sm font-semibold text-gray-800 mb-1">Notes</h3><p className="text-sm text-gray-600 mb-3">{inv.notes}</p></>}
            <h3 className="text-sm font-semibold text-gray-800 mb-1">Terms & Conditions</h3>
            <p className="text-sm text-gray-600 whitespace-pre-line">{inv.terms || c.invoice?.defaultTerms || ''}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span>{fmtMoney(inv.subTotal)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Discount</span><span>{fmtMoney(inv.itemDiscountTotal)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Taxable Amount</span><span>{fmtMoney(inv.taxableAmount)}</span></div>
            {!inv.isInterState ? (<>
              <div className="flex justify-between"><span className="text-gray-600">CGST</span><span>{fmtMoney(inv.cgstTotal)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">SGST</span><span>{fmtMoney(inv.sgstTotal)}</span></div>
            </>) : <div className="flex justify-between"><span className="text-gray-600">IGST</span><span>{fmtMoney(inv.igstTotal)}</span></div>}
            <div className="flex justify-between"><span className="text-gray-600">Round Off</span><span>{fmtMoney(inv.roundOff)}</span></div>
            <div className="flex justify-between border-t pt-2 text-base font-bold text-gray-800"><span>Grand Total</span><span className="text-brand-800">{fmtMoney(inv.grandTotal)}</span></div>
            <div className="flex justify-between text-green-700"><span>Amount Received</span><span>{fmtMoney(inv.amountPaid)}</span></div>
            <div className="flex justify-between text-amber-700 font-semibold"><span>Balance Due</span><span>{fmtMoney(inv.balanceAmount)}</span></div>
          </div>
        </div>
      </div>

      <div className="card no-print">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">Payment History</h2>
          <span className="text-sm text-gray-500">{payments.length} payment(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50"><tr>
              <th className="table-th">Date</th><th className="table-th">Method</th><th className="table-th">Reference</th><th className="table-th">Amount</th><th className="table-th">Recorded By</th>
            </tr></thead>
            <tbody className="divide-y">
              {payments.map(p => (
                <tr key={p._id}>
                  <td className="table-td">{fmtDate(p.paymentDate)}</td>
                  <td className="table-td">{p.method}</td>
                  <td className="table-td">{p.reference || '-'}</td>
                  <td className="table-td font-medium text-green-700">{fmtMoney(p.amount)}</td>
                  <td className="table-td">{p.recordedBy?.name || '-'}</td>
                </tr>
              ))}
              {payments.length === 0 && <tr><td className="table-td text-gray-500 py-6" colSpan={5}>No payments recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {payOpen && (
        <Modal title={`Record Payment - ${inv.invoiceNumber}`} onClose={() => setPayOpen(false)}>
          <form onSubmit={recordPayment} className="space-y-3">
            <div className="bg-gray-50 rounded-lg p-3 text-sm">
              <div className="flex justify-between"><span>Balance Due</span><span className="font-semibold text-amber-700">{fmtMoney(inv.balanceAmount)}</span></div>
            </div>
            <div><label className="label">Amount *</label><input type="number" min="0.01" step="0.01" max={inv.balanceAmount} className="input" value={payForm.amount} onChange={e=>setPayForm({...payForm,amount:e.target.value})} required /></div>
            <div><label className="label">Method</label><select className="input" value={payForm.method} onChange={e=>setPayForm({...payForm,method:e.target.value})}>
              <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="GPAY">Google Pay</option><option value="PHONEPE">PhonePe</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option>
            </select></div>
            <div><label className="label">Payment Date</label><input type="date" className="input" value={payForm.paymentDate} onChange={e=>setPayForm({...payForm,paymentDate:e.target.value})} /></div>
            <div><label className="label">Reference</label><input className="input" value={payForm.reference} onChange={e=>setPayForm({...payForm,reference:e.target.value})} /></div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-secondary" onClick={()=>setPayOpen(false)}>Cancel</button><button type="submit" className="btn-primary">Save Payment</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
