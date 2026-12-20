import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Edit, Trash2 } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';

export default function CategoriesPage() {
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name:'', description:'' });

  const load = async () => { try { const { data } = await api.get('/categories'); setItems(data.data || []); } catch { toast.error('Failed to load categories'); } };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (editing) await api.put(`/categories/${editing._id}`, form);
      else await api.post('/categories', form);
      toast.success(editing ? 'Category updated' : 'Category added');
      setShow(false); setEditing(null); setForm({name:'',description:''}); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
  };
  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try { await api.delete(`/categories/${c._id}`); toast.success('Category deleted'); load(); } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Categories</h1><p className="text-sm text-gray-500">Organize products by category.</p></div>
        {isAdmin && <button className="btn-primary" onClick={()=>{setEditing(null);setForm({name:'',description:''});setShow(true);}}><Plus size={16}/> Add Category</button>}
      </div>
      <div className="card overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-gray-50"><tr><th className="table-th">Name</th><th className="table-th">Description</th><th className="table-th">Actions</th></tr></thead>
          <tbody className="divide-y">
            {items.map(c => (
              <tr key={c._id} className="hover:bg-gray-50">
                <td className="table-td font-medium text-gray-800">{c.name}</td>
                <td className="table-td">{c.description || '-'}</td>
                <td className="table-td">{isAdmin ? <div className="flex gap-1"><button className="p-2 hover:bg-gray-100 rounded" onClick={()=>{setEditing(c);setForm({name:c.name,description:c.description||''});setShow(true);}}><Edit size={16}/></button><button className="p-2 hover:bg-red-50 rounded text-red-600" onClick={()=>remove(c)}><Trash2 size={16}/></button></div> : <span className="text-xs text-gray-400">View only</span>}</td>
              </tr>
            ))}
            {items.length === 0 && <tr><td className="table-td py-10 text-center text-gray-500" colSpan={3}>No categories found.</td></tr>}
          </tbody>
        </table>
      </div>
      {show && (
        <Modal title={editing ? 'Edit Category' : 'Add Category'} onClose={()=>setShow(false)}>
          <form onSubmit={save} className="space-y-3">
            <div><label className="label">Category Name *</label><input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
            <div><label className="label">Description</label><textarea className="input" rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
            <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={()=>setShow(false)}>Cancel</button><button type="submit" className="btn-primary">Save</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
