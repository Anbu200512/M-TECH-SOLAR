import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import api from '../services/api';
import { fmtMoney, fmtDate, fmtDateTime } from '../utils/format';

export default function PaymentsPage() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/payments', { params: { q, method, from, to, limit: 200 } });
      setItems(data.data.items || []);
    } catch { toast.error('Failed to load payments'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const total = items.reduce((s, p) => s + Number(p.amount || 0), 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Payment History</h1>
        <p className="text-sm text-gray-500">Track all customer payments and receipts.</p>
      </div>

      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="sm:col-span-2 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Search by invoice or customer" value={q} onChange={e=>setQ(e.target.value)} />
        </div>
        <select className="input" value={method} onChange={e=>setMethod(e.target.value)}>
          <option value="">All Methods</option>
          <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="GPAY">Google Pay</option><option value="PHONEPE">PhonePe</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option>
        </select>
        <input type="date" className="input" value={from} onChange={e=>setFrom(e.target.value)} />
        <div className="flex flex-col sm:flex-row gap-2"><input type="date" className="input" value={to} onChange={e=>setTo(e.target.value)} /><button className="btn-secondary justify-center" onClick={load}>Filter</button></div>
      </div>

      <div className="card overflow-x-auto">
        <div className="px-5 py-3 border-b flex items-center justify-between bg-gray-50/50">
          <span className="text-sm text-gray-600">Total records: <span className="font-medium">{items.length}</span></span>
          <span className="text-sm font-semibold text-green-700">Total: {fmtMoney(total)}</span>
        </div>
        <table className="min-w-full">
          <thead className="bg-gray-50"><tr>
            <th className="table-th">Date</th>
            <th className="table-th">Invoice</th>
            <th className="table-th">Customer</th>
            <th className="table-th">Method</th>
            <th className="table-th">Reference</th>
            <th className="table-th">Amount</th>
            <th className="table-th">Recorded By</th>
          </tr></thead>
          <tbody className="divide-y">
            {!loading && items.map(p => (
              <tr key={p._id} className="hover:bg-gray-50">
                <td className="table-td">{fmtDate(p.paymentDate)}</td>
                <td className="table-td font-medium text-brand-700">{p.invoice?.invoiceNumber || '-'}</td>
                <td className="table-td">{p.invoice?.customerSnapshot?.name || '-'}</td>
                <td className="table-td">{p.method}</td>
                <td className="table-td">{p.reference || '-'}</td>
                <td className="table-td font-semibold text-green-700">{fmtMoney(p.amount)}</td>
                <td className="table-td">{p.recordedBy?.name || '-'}</td>
              </tr>
            ))}
            {!loading && items.length === 0 && <tr><td className="table-td text-center text-gray-500 py-10" colSpan={7}>No payments found.</td></tr>}
            {loading && <tr><td className="table-td text-center text-gray-500 py-10" colSpan={7}>Loading...</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
