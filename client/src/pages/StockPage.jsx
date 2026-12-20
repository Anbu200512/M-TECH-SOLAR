import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Search, ArrowUpDown, History } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { fmtMoney, fmtDateTime } from '../utils/format';
import { useAuth } from '../context/AuthContext';

export default function StockPage() {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState([]);
  const [txns, setTxns] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [adjustFor, setAdjustFor] = useState(null);
  const [form, setForm] = useState({ type:'IN', quantity:'', note:'' });
  const [historyFor, setHistoryFor] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, tRes] = await Promise.all([api.get('/products', { params: { q, limit: 200 } }), api.get('/stock/transactions', { params: { limit: 100 } })]);
      setProducts(pRes.data.data.items || []);
      setTxns(tRes.data.data || []);
    } catch { toast.error('Failed to load stock data'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const submitAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/products/${adjustFor._id}/adjust-stock`, { type: form.type, quantity: Number(form.quantity), note: form.note });
      toast.success('Stock updated');
      setAdjustFor(null); setForm({ type:'IN', quantity:'', note:'' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Stock update failed'); }
  };

  const openHistory = async (p) => {
    try { const { data } = await api.get(`/products/${p._id}/stock-history`); setHistoryFor({ product: p, items: data.data || [] }); }
    catch { toast.error('Failed to load history'); }
  };

  const lowCount = products.filter(p => Number(p.stockQty) <= Number(p.minStockLevel)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Stock Management</h1><p className="text-sm text-gray-500">Monitor inventory, adjust stock, and review stock movement.</p></div>
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2 rounded-lg text-sm">Low stock items: <span className="font-semibold">{lowCount}</span></div>
      </div>
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input className="input pl-9" placeholder="Search products..." value={q} onChange={e=>setQ(e.target.value)} /></div>
        <button className="btn-secondary justify-center" onClick={load}>Search</button>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card overflow-x-auto">
          <div className="px-5 py-4 border-b font-semibold text-gray-800">Current Stock</div>
          <table className="min-w-full">
            <thead className="bg-gray-50"><tr><th className="table-th">Product</th><th className="table-th">Stock</th><th className="table-th">Min</th><th className="table-th">Value</th><th className="table-th">Actions</th></tr></thead>
            <tbody className="divide-y">
              {!loading && products.map(p => (
                <tr key={p._id} className="hover:bg-gray-50">
                  <td className="table-td"><div className="font-medium text-gray-800">{p.name}</div><div className="text-xs text-gray-400">{p.sku || ''}</div></td>
                  <td className="table-td"><span className={Number(p.stockQty) <= Number(p.minStockLevel) ? 'text-amber-700 font-semibold' : 'font-medium'}>{p.stockQty}</span></td>
                  <td className="table-td">{p.minStockLevel}</td>
                  <td className="table-td">{fmtMoney(Number(p.stockQty)*Number(p.sellingPrice||0))}</td>
                  <td className="table-td"><div className="flex gap-1">
                    {isAdmin && <button className="p-2 hover:bg-gray-100 rounded" title="Adjust stock" onClick={()=>{setAdjustFor(p); setForm({type:'IN', quantity:'', note:''});}}><ArrowUpDown size={16}/></button>}
                    <button className="p-2 hover:bg-gray-100 rounded" title="History" onClick={()=>openHistory(p)}><History size={16}/></button>
                  </div></td>
                </tr>
              ))}
              {!loading && products.length === 0 && <tr><td className="table-td py-8 text-center text-gray-500" colSpan={5}>No products found.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="card overflow-x-auto">
          <div className="px-5 py-4 border-b font-semibold text-gray-800">Recent Stock Transactions</div>
          <table className="min-w-full">
            <thead className="bg-gray-50"><tr><th className="table-th">Time</th><th className="table-th">Product</th><th className="table-th">Type</th><th className="table-th">Qty</th><th className="table-th">Stock</th></tr></thead>
            <tbody className="divide-y">
              {txns.map(t => (
                <tr key={t._id}>
                  <td className="table-td text-xs text-gray-500">{fmtDateTime(t.createdAt)}</td>
                  <td className="table-td">{t.product?.name || '-'}</td>
                  <td className="table-td"><span className={`px-2 py-0.5 rounded-full text-xs ${t.type==='IN'||t.type==='CANCEL_RESTORE'?'bg-green-100 text-green-800':'bg-amber-100 text-amber-800'}`}>{t.type}</span></td>
                  <td className="table-td">{t.quantity}</td>
                  <td className="table-td">{t.previousStock} → {t.newStock}</td>
                </tr>
              ))}
              {txns.length === 0 && <tr><td className="table-td py-8 text-center text-gray-500" colSpan={5}>No stock transactions yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {adjustFor && (
        <Modal title={`Adjust Stock - ${adjustFor.name}`} onClose={()=>setAdjustFor(null)}>
          <form onSubmit={submitAdjust} className="space-y-3">
            <div className="text-sm text-gray-600">Current stock: <span className="font-semibold text-gray-800">{adjustFor.stockQty}</span></div>
            <div><label className="label">Type</label><select className="input" value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="IN">Stock In (add)</option><option value="OUT">Stock Out (remove)</option><option value="ADJUSTMENT">Set Absolute Quantity</option></select></div>
            <div><label className="label">Quantity *</label><input type="number" min="0" step="1" className="input" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} required /></div>
            <div><label className="label">Note</label><input className="input" value={form.note} onChange={e=>setForm({...form,note:e.target.value})} /></div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setAdjustFor(null)}>Cancel</button><button type="submit" className="btn-primary">Update Stock</button></div>
          </form>
        </Modal>
      )}

      {historyFor && (
        <Modal title={`Stock History - ${historyFor.product.name}`} onClose={()=>setHistoryFor(null)} wide>
          <div className="overflow-x-auto">
            <table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Time</th><th className="table-th">Type</th><th className="table-th">Qty</th><th className="table-th">Prev</th><th className="table-th">New</th><th className="table-th">Note</th></tr></thead>
              <tbody className="divide-y">
                {historyFor.items.map(t => (<tr key={t._id}><td className="table-td text-xs">{fmtDateTime(t.createdAt)}</td><td className="table-td">{t.type}</td><td className="table-td">{t.quantity}</td><td className="table-td">{t.previousStock}</td><td className="table-td">{t.newStock}</td><td className="table-td">{t.note || '-'}</td></tr>))}
                {historyFor.items.length === 0 && <tr><td className="table-td py-6 text-gray-500" colSpan={6}>No history.</td></tr>}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
