import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Search, Eye, Download, Printer, IndianRupee, Ban } from 'lucide-react';
import api from '../services/api';
import { fmtMoney, fmtDate, paymentBadge, statusLabel } from '../utils/format';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';

export default function InvoicesPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [payInv, setPayInv] = useState(null);
  const [payForm, setPayForm] = useState({ amount:'', method:'CASH', paymentDate: new Date().toISOString().slice(0,10), reference:'', notes:'' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/invoices', { params: { q, paymentStatus: status, from, to, limit: 100 } });
      setItems(data.data.items || []);
    } catch { toast.error('Failed to load invoices'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const downloadPdf = async (inv) => {
    const res = await api.get(`/invoices/${inv._id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a'); a.href = url; a.download = `${inv.invoiceNumber}.pdf`; a.click(); window.URL.revokeObjectURL(url);
  };
  const printPdf = async (inv) => {
    const res = await api.get(`/invoices/${inv._id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(res.data);
    const w = window.open(url); if (w) w.onload = () => w.print();
  };
  const recordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/payments', { invoiceId: payInv._id, amount: Number(payForm.amount), method: payForm.method, paymentDate: payForm.paymentDate, reference: payForm.reference, notes: payForm.notes });
      toast.success('Payment recorded');
      setPayInv(null);
      setPayForm({ amount:'', method:'CASH', paymentDate: new Date().toISOString().slice(0,10), reference:'', notes:'' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to record payment'); }
  };
  const cancelInvoice = async (inv) => {
    if (!confirm(`Cancel invoice ${inv.invoiceNumber}? Stock will be restored for finalized invoices.`)) return;
    const reason = prompt('Reason for cancellation (optional)') || '';
    try { await api.post(`/invoices/${inv._id}/cancel`, { reason }); toast.success('Invoice cancelled'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Failed to cancel'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">All Invoices</h1>
          <p className="text-sm text-gray-500">Search, view, print and manage invoices.</p>
        </div>
        <Link to="/billing/new" className="btn-primary">Create New Bill</Link>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="sm:col-span-2 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Search invoice no / customer / mobile" value={q} onChange={e=>setQ(e.target.value)} />
        </div>
        <select className="input" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">All Payment Status</option>
          <option value="PAID">Paid</option>
          <option value="PARTIALLY_PAID">Partially Paid</option>
          <option value="UNPAID">Unpaid</option>
        </select>
        <input type="date" className="input" value={from} onChange={e=>setFrom(e.target.value)} />
        <div className="flex flex-col sm:flex-row gap-2">
          <input type="date" className="input" value={to} onChange={e=>setTo(e.target.value)} />
          <button className="btn-secondary justify-center" onClick={load}>Filter</button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="table-th">Invoice</th>
              <th className="table-th">Date</th>
              <th className="table-th">Customer</th>
              <th className="table-th">Total</th>
              <th className="table-th">Paid</th>
              <th className="table-th">Balance</th>
              <th className="table-th">Status</th>
              <th className="table-th">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {!loading && items.map(inv => (
              <tr key={inv._id} className="hover:bg-gray-50">
                <td className="table-td">
                  <Link to={`/invoices/${inv._id}`} className="font-medium text-brand-700 hover:underline">{inv.invoiceNumber}</Link>
                  {inv.status === 'DRAFT' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">DRAFT</span>}
                  {inv.status === 'CANCELLED' && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-600">CANCELLED</span>}
                </td>
                <td className="table-td">{fmtDate(inv.invoiceDate)}</td>
                <td className="table-td"><div>{inv.customerSnapshot?.name || '-'}</div><div className="text-xs text-gray-400">{inv.customerSnapshot?.mobile}</div></td>
                <td className="table-td font-medium">{fmtMoney(inv.grandTotal)}</td>
                <td className="table-td text-green-700">{fmtMoney(inv.amountPaid)}</td>
                <td className="table-td text-amber-700">{fmtMoney(inv.balanceAmount)}</td>
                <td className="table-td"><span className={`px-2 py-1 rounded-full text-xs font-medium ${paymentBadge(inv.paymentStatus)}`}>{statusLabel(inv.paymentStatus)}</span></td>
                <td className="table-td">
                  <div className="flex items-center gap-1">
                    <Link to={`/invoices/${inv._id}`} className="p-2 hover:bg-gray-100 rounded" title="View"><Eye size={16}/></Link>
                    <button className="p-2 hover:bg-gray-100 rounded" title="Download PDF" onClick={()=>downloadPdf(inv)}><Download size={16}/></button>
                    <button className="p-2 hover:bg-gray-100 rounded" title="Print" onClick={()=>printPdf(inv)}><Printer size={16}/></button>
                    {inv.status === 'FINALIZED' && inv.balanceAmount > 0 && <button className="p-2 hover:bg-gray-100 rounded text-green-700" title="Record Payment" onClick={()=>{ setPayInv(inv); setPayForm(f=>({...f, amount: inv.balanceAmount})); }}><IndianRupee size={16}/></button>}
                    {isAdmin && inv.status !== 'CANCELLED' && <button className="p-2 hover:bg-red-50 rounded text-red-600" title="Cancel" onClick={()=>cancelInvoice(inv)}><Ban size={16}/></button>}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && <tr><td className="table-td text-center text-gray-500 py-10" colSpan={8}>No invoices found.</td></tr>}
            {loading && <tr><td className="table-td text-center text-gray-500 py-10" colSpan={8}>Loading...</td></tr>}
          </tbody>
        </table>
      </div>

      {payInv && (
        <Modal title={`Record Payment - ${payInv.invoiceNumber}`} onClose={() => setPayInv(null)}>
          <form onSubmit={recordPayment} className="space-y-3">
            <div className="bg-gray-50 rounded-lg p-3 text-sm">
              <div className="flex justify-between"><span>Grand Total</span><span className="font-medium">{fmtMoney(payInv.grandTotal)}</span></div>
              <div className="flex justify-between"><span>Already Paid</span><span className="font-medium">{fmtMoney(payInv.amountPaid)}</span></div>
              <div className="flex justify-between text-amber-700 font-semibold"><span>Balance</span><span>{fmtMoney(payInv.balanceAmount)}</span></div>
            </div>
            <div><label className="label">Amount *</label><input type="number" min="0.01" step="0.01" max={payInv.balanceAmount} className="input" value={payForm.amount} onChange={e=>setPayForm({...payForm,amount:e.target.value})} required /></div>
            <div><label className="label">Method</label><select className="input" value={payForm.method} onChange={e=>setPayForm({...payForm,method:e.target.value})}>
              <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="GPAY">Google Pay</option><option value="PHONEPE">PhonePe</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option>
            </select></div>
            <div><label className="label">Payment Date</label><input type="date" className="input" value={payForm.paymentDate} onChange={e=>setPayForm({...payForm,paymentDate:e.target.value})} /></div>
            <div><label className="label">Reference</label><input className="input" value={payForm.reference} onChange={e=>setPayForm({...payForm,reference:e.target.value})} /></div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-secondary" onClick={()=>setPayInv(null)}>Cancel</button><button type="submit" className="btn-primary">Save Payment</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
