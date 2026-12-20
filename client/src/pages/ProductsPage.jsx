import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Search, Edit, Trash2 } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { fmtMoney } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const empty = { name:'', sku:'', category:'', brand:'', modelNumber:'', hsnCode:'', description:'', purchasePrice:0, sellingPrice:0, gstPercent:0, stockQty:0, minStockLevel:0, unit:'Piece', warrantyPeriod:'', status:'ACTIVE' };

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        api.get('/products', { params: { q, category, limit: 200 } }),
        api.get('/categories')
      ]);
      setItems(pRes.data.data.items || []);
      setCategories(cRes.data.data || []);
    } catch { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setShow(true); };
  const openEdit = (p) => { setEditing(p); setForm({ ...empty, ...p, category: p.category?._id || p.category || '' }); setShow(true); };
  const save = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, purchasePrice:Number(form.purchasePrice||0), sellingPrice:Number(form.sellingPrice||0), gstPercent:Number(form.gstPercent||0), stockQty:Number(form.stockQty||0), minStockLevel:Number(form.minStockLevel||0) };
      if (!payload.category) payload.category = null;
      if (editing) await api.put(`/products/${editing._id}`, payload);
      else await api.post('/products', payload);
      toast.success(editing ? 'Product updated' : 'Product added');
      setShow(false); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
  };
  const remove = async (p) => {
    if (!confirm(`Deactivate product "${p.name}"?`)) return;
    try { await api.delete(`/products/${p._id}`); toast.success('Product deactivated'); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Products</h1><p className="text-sm text-gray-500">Manage solar products, pricing and stock.</p></div>
        {isAdmin && <button className="btn-primary" onClick={openNew}><Plus size={16}/> Add Product</button>}
      </div>
      <div className="card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input className="input pl-9" placeholder="Search name / SKU / brand..." value={q} onChange={e=>setQ(e.target.value)} /></div>
        <select className="input" value={category} onChange={e=>setCategory(e.target.value)}><option value="">All Categories</option>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select>
        <button className="btn-secondary justify-center" onClick={load}>Filter</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gray-50"><tr>
            <th className="table-th">Product</th><th className="table-th">Category</th><th className="table-th">Price</th><th className="table-th">GST</th><th className="table-th">Stock</th><th className="table-th">Status</th><th className="table-th">Actions</th>
          </tr></thead>
          <tbody className="divide-y">
            {!loading && items.map(p => (
              <tr key={p._id} className="hover:bg-gray-50">
                <td className="table-td"><div className="font-medium text-gray-800">{p.name}</div><div className="text-xs text-gray-400">{p.sku || 'No SKU'} {p.brand ? `• ${p.brand}` : ''}</div></td>
                <td className="table-td">{p.categoryName || p.category?.name || '-'}</td>
                <td className="table-td">{fmtMoney(p.sellingPrice)}</td>
                <td className="table-td">{p.gstPercent}%</td>
                <td className="table-td"><span className={Number(p.stockQty) <= Number(p.minStockLevel) ? 'text-amber-700 font-medium' : ''}>{p.stockQty} {p.unit}</span>{Number(p.stockQty) <= Number(p.minStockLevel) && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Low</span>}</td>
                <td className="table-td"><span className={`px-2 py-1 rounded-full text-xs ${p.status==='ACTIVE'?'bg-green-100 text-green-800':'bg-gray-100 text-gray-600'}`}>{p.status}</span></td>
                <td className="table-td">
                  {isAdmin ? <div className="flex gap-1"><button className="p-2 hover:bg-gray-100 rounded" onClick={()=>openEdit(p)}><Edit size={16}/></button><button className="p-2 hover:bg-red-50 rounded text-red-600" onClick={()=>remove(p)}><Trash2 size={16}/></button></div> : <span className="text-xs text-gray-400">View only</span>}
                </td>
              </tr>
            ))}
            {!loading && items.length === 0 && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={7}>No products found.</td></tr>}
            {loading && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={7}>Loading...</td></tr>}
          </tbody>
        </table>
      </div>

      {show && (
        <Modal title={editing ? 'Edit Product' : 'Add Product'} onClose={()=>setShow(false)} wide>
          <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2"><label className="label">Product Name *</label><input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
            <div><label className="label">SKU / Product Code</label><input className="input" value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} /></div>
            <div><label className="label">Category</label><select className="input" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Select category</option>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
            <div><label className="label">Brand</label><input className="input" value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})} /></div>
            <div><label className="label">Model Number</label><input className="input" value={form.modelNumber} onChange={e=>setForm({...form,modelNumber:e.target.value})} /></div>
            <div><label className="label">HSN Code</label><input className="input" value={form.hsnCode} onChange={e=>setForm({...form,hsnCode:e.target.value})} /></div>
            <div><label className="label">Unit</label><input className="input" value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})} placeholder="Piece / Set / Meter" /></div>
            <div><label className="label">Purchase Price</label><input type="number" min="0" step="0.01" className="input" value={form.purchasePrice} onChange={e=>setForm({...form,purchasePrice:e.target.value})} /></div>
            <div><label className="label">Selling Price *</label><input type="number" min="0" step="0.01" className="input" value={form.sellingPrice} onChange={e=>setForm({...form,sellingPrice:e.target.value})} required /></div>
            <div><label className="label">GST %</label><input type="number" min="0" step="0.01" className="input" value={form.gstPercent} onChange={e=>setForm({...form,gstPercent:e.target.value})} /></div>
            <div><label className="label">Stock Quantity</label><input type="number" step="1" className="input" value={form.stockQty} onChange={e=>setForm({...form,stockQty:e.target.value})} /></div>
            <div><label className="label">Min Stock Level</label><input type="number" min="0" step="1" className="input" value={form.minStockLevel} onChange={e=>setForm({...form,minStockLevel:e.target.value})} /></div>
            <div><label className="label">Warranty Period</label><input className="input" value={form.warrantyPeriod} onChange={e=>setForm({...form,warrantyPeriod:e.target.value})} placeholder="e.g. 5 Years" /></div>
            <div><label className="label">Status</label><select className="input" value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
            <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input" rows={2} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2 mt-2"><button type="button" className="btn-secondary" onClick={()=>setShow(false)}>Cancel</button><button type="submit" className="btn-primary">Save Product</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
