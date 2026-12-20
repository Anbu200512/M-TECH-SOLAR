import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Edit, Trash2 } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { fmtMoney, fmtDate } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const empty = { title:'', category:'Other', amount:'', date: new Date().toISOString().slice(0,10), paymentMethod:'CASH', description:'' };

export default function ExpensesPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(0);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [filters, setFilters] = useState({ q:'', category:'', from:'', to:'' });

  const load = async () => {
    try { const { data } = await api.get('/expenses', { params: { ...filters, limit: 200 } }); setItems(data.data.items || []); setSummary(data.data.sum || 0); }
    catch { toast.error('Failed to load expenses'); }
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, amount: Number(form.amount) };
      if (editing) await api.put(`/expenses/${editing._id}`, payload); else await api.post('/expenses', payload);
      toast.success(editing ? 'Expense updated' : 'Expense added'); setShow(false); setEditing(null); setForm(empty); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
  };
  const remove = async (exp) => {
    if (!confirm(`Delete expense "${exp.title}"?`)) return;
    try { await api.delete(`/expenses/${exp._id}`); toast.success('Expense deleted'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Expenses</h1><p className="text-sm text-gray-500">Track business expenses.</p></div>
        <button className="btn-primary" onClick={()=>{setEditing(null);setForm(empty);setShow(true);}}><Plus size={16}/> Add Expense</button>
      </div>
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <input className="input sm:col-span-2" placeholder="Search title..." value={filters.q} onChange={e=>setFilters({...filters,q:e.target.value})} />
        <select className="input" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}>
          <option value="">All Categories</option>
          {['Transportation','Electricity','Salary','Rent','Maintenance','Purchases','Other'].map(c=><option key={c} value={c}>{c}</option>)}
        </select>
        <input type="date" className="input" value={filters.from} onChange={e=>setFilters({...filters,from:e.target.value})} />
        <div className="flex flex-col sm:flex-row gap-2"><input type="date" className="input" value={filters.to} onChange={e=>setFilters({...filters,to:e.target.value})} /><button className="btn-secondary justify-center" onClick={load}>Filter</button></div>
      </div>
      <div className="card overflow-x-auto">
        <div className="px-5 py-3 border-b bg-gray-50/50 flex justify-between text-sm"><span>Records: <span className="font-medium">{items.length}</span></span><span className="font-semibold text-rose-700">Total: {fmtMoney(summary)}</span></div>
        <table className="min-w-full">
          <thead className="bg-gray-50"><tr><th className="table-th">Date</th><th className="table-th">Title</th><th className="table-th">Category</th><th className="table-th">Method</th><th className="table-th">Amount</th><th className="table-th">Actions</th></tr></thead>
          <tbody className="divide-y">
            {items.map(exp => (
              <tr key={exp._id} className="hover:bg-gray-50">
                <td className="table-td">{fmtDate(exp.date)}</td>
                <td className="table-td"><div className="font-medium text-gray-800">{exp.title}</div><div className="text-xs text-gray-400">{exp.description}</div></td>
                <td className="table-td">{exp.category}</td>
                <td className="table-td">{exp.paymentMethod}</td>
                <td className="table-td font-semibold text-rose-700">{fmtMoney(exp.amount)}</td>
                <td className="table-td"><div className="flex gap-1">
                  <button className="p-2 hover:bg-gray-100 rounded" onClick={()=>{setEditing(exp); setForm({ title:exp.title, category:exp.category, amount:exp.amount, date: String(exp.date).slice(0,10), paymentMethod:exp.paymentMethod||'CASH', description:exp.description||'' }); setShow(true);}}><Edit size={16}/></button>
                  {isAdmin && <button className="p-2 hover:bg-red-50 rounded text-red-600" onClick={()=>remove(exp)}><Trash2 size={16}/></button>}
                </div></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={6}>No expenses found.</td></tr>}
          </tbody>
        </table>
      </div>

      {show && (
        <Modal title={editing ? 'Edit Expense' : 'Add Expense'} onClose={()=>setShow(false)}>
          <form onSubmit={save} className="space-y-3">
            <div><label className="label">Title *</label><input className="input" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Category</label><select className="input" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Transportation','Electricity','Salary','Rent','Maintenance','Purchases','Other'].map(c=><option key={c} value={c}>{c}</option>)}</select></div>
              <div><label className="label">Amount *</label><input type="number" min="0" step="0.01" className="input" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} required /></div>
              <div><label className="label">Date</label><input type="date" className="input" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} /></div>
              <div><label className="label">Payment Method</label><select className="input" value={form.paymentMethod} onChange={e=>setForm({...form,paymentMethod:e.target.value})}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option></select></div>
            </div>
            <div><label className="label">Description</label><textarea className="input" rows={2} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setShow(false)}>Cancel</button><button type="submit" className="btn-primary">Save</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
