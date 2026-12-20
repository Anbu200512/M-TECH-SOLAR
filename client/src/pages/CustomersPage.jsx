import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, Edit, Trash2, Eye } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { fmtMoney } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const empty = { name:'', mobile:'', alternateMobile:'', email:'', address:'', city:'', district:'', state:'Tamil Nadu', pincode:'', gstin:'', customerType:'INDIVIDUAL', notes:'' };

export default function CustomersPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [view, setView] = useState(null);

  const load = async () => {
    setLoading(true);
    try { const { data } = await api.get('/customers', { params: { q, limit: 200 } }); setItems(data.data.items || []); }
    catch { toast.error('Failed to load customers'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setShow(true); };
  const openEdit = (c) => { setEditing(c); setForm({ ...empty, ...c }); setShow(true); };
  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/customers/${editing._id}`, form);
      else await api.post('/customers', form);
      toast.success(editing ? 'Customer updated' : 'Customer added');
      setShow(false); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
  };
  const remove = async (c) => {
    if (!confirm(`Delete customer "${c.name}"?`)) return;
    try { await api.delete(`/customers/${c._id}`); toast.success('Customer deleted'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };
  const openView = async (c) => {
    try { const { data } = await api.get(`/customers/${c._id}`); setView(data.data); }
    catch { toast.error('Failed to load customer details'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Customers</h1><p className="text-sm text-gray-500">Manage customer details and purchase history.</p></div>
        <button className="btn-primary" onClick={openNew}><Plus size={16}/> Add Customer</button>
      </div>
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input className="input pl-9" placeholder="Search by name, mobile, email, city..." value={q} onChange={e=>setQ(e.target.value)} /></div>
        <button className="btn-secondary justify-center" onClick={load}>Search</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gray-50"><tr>
            <th className="table-th">Name</th><th className="table-th">Mobile</th><th className="table-th">City</th><th className="table-th">Type</th><th className="table-th">GSTIN</th><th className="table-th">Actions</th>
          </tr></thead>
          <tbody className="divide-y">
            {!loading && items.map(c => (
              <tr key={c._id} className="hover:bg-gray-50">
                <td className="table-td font-medium text-gray-800">{c.name}<div className="text-xs text-gray-400">{c.email}</div></td>
                <td className="table-td">{c.mobile}</td>
                <td className="table-td">{c.city || '-'}</td>
                <td className="table-td">{c.customerType}</td>
                <td className="table-td">{c.gstin || '-'}</td>
                <td className="table-td">
                  <div className="flex gap-1">
                    <button className="p-2 hover:bg-gray-100 rounded" onClick={()=>openView(c)} title="View"><Eye size={16}/></button>
                    <button className="p-2 hover:bg-gray-100 rounded" onClick={()=>openEdit(c)} title="Edit"><Edit size={16}/></button>
                    {isAdmin && <button className="p-2 hover:bg-red-50 rounded text-red-600" onClick={()=>remove(c)} title="Delete"><Trash2 size={16}/></button>}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={6}>No customers found.</td></tr>}
            {loading && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={6}>Loading...</td></tr>}
          </tbody>
        </table>
      </div>

      {show && (
        <Modal title={editing ? 'Edit Customer' : 'Add Customer'} onClose={()=>setShow(false)} wide>
          <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
            <div><label className="label">Mobile *</label><input className="input" value={form.mobile} onChange={e=>setForm({...form,mobile:e.target.value})} required /></div>
            <div><label className="label">Alternate Mobile</label><input className="input" value={form.alternateMobile} onChange={e=>setForm({...form,alternateMobile:e.target.value})} /></div>
            <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={form.address} onChange={e=>setForm({...form,address:e.target.value})} /></div>
            <div><label className="label">City</label><input className="input" value={form.city} onChange={e=>setForm({...form,city:e.target.value})} /></div>
            <div><label className="label">District</label><input className="input" value={form.district} onChange={e=>setForm({...form,district:e.target.value})} /></div>
            <div><label className="label">State</label><input className="input" value={form.state} onChange={e=>setForm({...form,state:e.target.value})} /></div>
            <div><label className="label">Pincode</label><input className="input" value={form.pincode} onChange={e=>setForm({...form,pincode:e.target.value})} /></div>
            <div><label className="label">GSTIN</label><input className="input" value={form.gstin} onChange={e=>setForm({...form,gstin:e.target.value})} /></div>
            <div><label className="label">Customer Type</label><select className="input" value={form.customerType} onChange={e=>setForm({...form,customerType:e.target.value})}><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business</option></select></div>
            <div className="sm:col-span-2"><label className="label">Notes</label><textarea className="input" rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2 mt-2"><button type="button" className="btn-secondary" onClick={()=>setShow(false)}>Cancel</button><button type="submit" className="btn-primary">Save</button></div>
          </form>
        </Modal>
      )}

      {view && (
        <Modal title={`Customer: ${view.customer.name}`} onClose={()=>setView(null)} wide>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">Total Purchases</div><div className="font-semibold text-gray-800">{fmtMoney(view.stats.totalPurchases)}</div></div>
            <div className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">Total Paid</div><div className="font-semibold text-green-700">{fmtMoney(view.stats.totalPaid)}</div></div>
            <div className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">Outstanding</div><div className="font-semibold text-amber-700">{fmtMoney(view.stats.balance)}</div></div>
          </div>
          <div className="text-sm text-gray-600 space-y-1 mb-4">
            <div><span className="text-gray-500">Mobile:</span> {view.customer.mobile}</div>
            <div><span className="text-gray-500">Address:</span> {[view.customer.address, view.customer.city, view.customer.district, view.customer.state, view.customer.pincode].filter(Boolean).join(', ') || '-'}</div>
            <div><span className="text-gray-500">GSTIN:</span> {view.customer.gstin || '-'}</div>
          </div>
          <h4 className="font-semibold text-gray-800 mb-2">Invoice History</h4>
          <div className="overflow-x-auto border rounded-lg">
            <table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Invoice</th><th className="table-th">Date</th><th className="table-th">Total</th><th className="table-th">Balance</th><th className="table-th">Status</th></tr></thead>
              <tbody className="divide-y">
                {view.invoices.map(inv => (<tr key={inv._id}><td className="table-td">{inv.invoiceNumber}</td><td className="table-td">{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</td><td className="table-td">{fmtMoney(inv.grandTotal)}</td><td className="table-td">{fmtMoney(inv.balanceAmount)}</td><td className="table-td">{inv.paymentStatus}</td></tr>))}
                {view.invoices.length === 0 && <tr><td className="table-td text-gray-500" colSpan={5}>No invoices.</td></tr>}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
