import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { isAdmin, user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name:'', email:'', username:'', password:'', role:'BILLING_STAFF' });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/settings');
      setSettings(data.data);
      if (isAdmin) {
        const u = await api.get('/settings/users');
        setUsers(u.data.data || []);
      }
    } catch { toast.error('Failed to load settings'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      const { data } = await api.put('/settings', settings);
      setSettings(data.data);
      toast.success('Settings saved');
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const update = (path, value) => {
    setSettings(prev => {
      const next = structuredClone(prev);
      const keys = path.split('.');
      let obj = next;
      for (let i=0;i<keys.length-1;i++) { obj[keys[i]] = obj[keys[i]] || {}; obj = obj[keys[i]]; }
      obj[keys[keys.length-1]] = value;
      return next;
    });
  };

  const handleLogo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 500) { toast.error('Logo must be under 500KB'); return; }
    const reader = new FileReader();
    reader.onload = () => update('logoUrl', reader.result);
    reader.readAsDataURL(file);
  };

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/settings/users', newUser);
      toast.success('User created');
      setNewUser({ name:'', email:'', username:'', password:'', role:'BILLING_STAFF' });
      const u = await api.get('/settings/users'); setUsers(u.data.data || []);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create user'); }
  };

  const toggleUser = async (u) => {
    try { await api.put(`/settings/users/${u._id}`, { isActive: !u.isActive }); load(); }
    catch (err) { toast.error(err.response?.data?.message || 'Update failed'); }
  };

  const exportBackup = async () => {
    try {
      const { data } = await api.get('/settings/backup/export');
      const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `mtech-solar-backup-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
    } catch (err) { toast.error(err.response?.data?.message || 'Export failed'); }
  };

  const restoreBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm('Restore backup? This will replace existing business data (customers, products, invoices, payments, expenses). Users will not be removed.')) { e.target.value=''; return; }
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await api.post('/settings/backup/restore', json);
      toast.success('Backup restored');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Restore failed. Invalid backup.'); }
    finally { e.target.value = ''; }
  };

  if (loading || !settings) return <div className="py-10 text-center text-gray-500">Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Company & Settings</h1>
        <p className="text-sm text-gray-500">Manage company profile, invoice settings, users and backups.</p>
      </div>

      <form onSubmit={save} className="space-y-6">
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Company Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="label">Company Name</label><input className="input" value={settings.companyName||''} onChange={e=>update('companyName',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Founder / Contact Person</label><input className="input" value={settings.founderName||''} onChange={e=>update('founderName',e.target.value)} disabled={!isAdmin} /></div>
            <div className="md:col-span-2"><label className="label">Address Line 1</label><input className="input" value={settings.addressLine1||''} onChange={e=>update('addressLine1',e.target.value)} disabled={!isAdmin} /></div>
            <div className="md:col-span-2"><label className="label">Address Line 2</label><input className="input" value={settings.addressLine2||''} onChange={e=>update('addressLine2',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">District</label><input className="input" value={settings.district||''} onChange={e=>update('district',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">State</label><input className="input" value={settings.state||''} onChange={e=>update('state',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Pincode</label><input className="input" value={settings.pincode||''} onChange={e=>update('pincode',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">State Code</label><input className="input" value={settings.stateCode||''} onChange={e=>update('stateCode',e.target.value)} disabled={!isAdmin} placeholder="33 for Tamil Nadu" /></div>
            <div><label className="label">Phone 1</label><input className="input" value={settings.phone1||''} onChange={e=>update('phone1',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Phone 2</label><input className="input" value={settings.phone2||''} onChange={e=>update('phone2',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Email</label><input className="input" value={settings.email||''} onChange={e=>update('email',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">GSTIN (optional)</label><input className="input" value={settings.gstin||''} onChange={e=>update('gstin',e.target.value)} disabled={!isAdmin} /></div>
            <div className="md:col-span-2">
              <label className="label">Company Logo</label>
              <div className="flex items-center gap-4">
                {settings.logoUrl ? <img src={settings.logoUrl} alt="logo" className="h-16 w-16 object-contain border rounded bg-white" /> : <div className="h-16 w-16 border rounded bg-gray-50 flex items-center justify-center text-xs text-gray-400">No logo</div>}
                {isAdmin && <input type="file" accept="image/*" onChange={handleLogo} className="text-sm" />}
                {isAdmin && settings.logoUrl && <button type="button" className="btn-secondary" onClick={()=>update('logoUrl','')}>Remove</button>}
              </div>
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Invoice Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="label">Invoice Prefix</label><input className="input" value={settings.invoice?.prefix||''} onChange={e=>update('invoice.prefix',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Next Invoice Number</label><input type="number" min="1" className="input" value={settings.invoice?.nextNumber||1} onChange={e=>update('invoice.nextNumber',Number(e.target.value))} disabled={!isAdmin} /></div>
            <div><label className="label">Default Payment Terms</label><input className="input" value={settings.invoice?.defaultPaymentTerms||''} onChange={e=>update('invoice.defaultPaymentTerms',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Tax Calculation Mode</label>
              <select className="input" value={settings.invoice?.taxMode||'EXCLUSIVE'} onChange={e=>update('invoice.taxMode',e.target.value)} disabled={!isAdmin}>
                <option value="EXCLUSIVE">Tax Exclusive (add GST on rate)</option>
                <option value="INCLUSIVE">Tax Inclusive (rate includes GST)</option>
              </select>
            </div>
            <div className="md:col-span-2"><label className="label">Default Notes</label><textarea className="input" rows={2} value={settings.invoice?.defaultNotes||''} onChange={e=>update('invoice.defaultNotes',e.target.value)} disabled={!isAdmin} /></div>
            <div className="md:col-span-2"><label className="label">Default Terms & Conditions</label><textarea className="input" rows={3} value={settings.invoice?.defaultTerms||''} onChange={e=>update('invoice.defaultTerms',e.target.value)} disabled={!isAdmin} /></div>
            <div className="md:col-span-2"><label className="label">Invoice Footer</label><input className="input" value={settings.invoice?.footerText||''} onChange={e=>update('invoice.footerText',e.target.value)} disabled={!isAdmin} /></div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Bank Details (for Invoice)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div><label className="label">Account Name</label><input className="input" value={settings.bank?.accountName||''} onChange={e=>update('bank.accountName',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Bank Name</label><input className="input" value={settings.bank?.bankName||''} onChange={e=>update('bank.bankName',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Account Number</label><input className="input" value={settings.bank?.accountNumber||''} onChange={e=>update('bank.accountNumber',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">IFSC</label><input className="input" value={settings.bank?.ifsc||''} onChange={e=>update('bank.ifsc',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">Branch</label><input className="input" value={settings.bank?.branch||''} onChange={e=>update('bank.branch',e.target.value)} disabled={!isAdmin} /></div>
            <div><label className="label">UPI ID</label><input className="input" value={settings.bank?.upiId||''} onChange={e=>update('bank.upiId',e.target.value)} disabled={!isAdmin} /></div>
          </div>
          <div className="mt-4">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={!!settings.allowNegativeStock} onChange={e=>update('allowNegativeStock', e.target.checked)} disabled={!isAdmin} />
              Allow negative stock (not recommended)
            </label>
          </div>
        </div>

        {isAdmin && <div className="flex justify-end"><button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Settings'}</button></div>}
      </form>

      {isAdmin && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">User Management</h2>
          <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 mb-4">
            <input className="input" placeholder="Name" value={newUser.name} onChange={e=>setNewUser({...newUser,name:e.target.value})} required />
            <input className="input" placeholder="Email" type="email" value={newUser.email} onChange={e=>setNewUser({...newUser,email:e.target.value})} required />
            <input className="input" placeholder="Username" value={newUser.username} onChange={e=>setNewUser({...newUser,username:e.target.value})} required />
            <input className="input" placeholder="Password" type="password" value={newUser.password} onChange={e=>setNewUser({...newUser,password:e.target.value})} required />
            <div className="flex flex-col sm:flex-row gap-2">
              <select className="input" value={newUser.role} onChange={e=>setNewUser({...newUser,role:e.target.value})}><option value="BILLING_STAFF">Billing Staff</option><option value="ADMIN">Admin</option></select>
              <button className="btn-primary justify-center" type="submit">Add</button>
            </div>
          </form>
          <div className="overflow-x-auto">
            <table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Name</th><th className="table-th">Username</th><th className="table-th">Email</th><th className="table-th">Role</th><th className="table-th">Status</th><th className="table-th">Action</th></tr></thead>
              <tbody className="divide-y">
                {users.map(u => (
                  <tr key={u._id}><td className="table-td">{u.name}</td><td className="table-td">{u.username}</td><td className="table-td">{u.email}</td><td className="table-td">{u.role}</td><td className="table-td">{u.isActive ? <span className="text-green-700">Active</span> : <span className="text-red-600">Disabled</span>}</td>
                    <td className="table-td">{u._id !== user?.id && u._id !== user?._id && <button className="btn-secondary py-1 px-2 text-xs" onClick={()=>toggleUser(u)}>{u.isActive ? 'Disable' : 'Enable'}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isAdmin && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-2">Backup & Restore</h2>
          <p className="text-sm text-gray-500 mb-4">Export business data as JSON backup. Restore replaces existing business records (users are kept).</p>
          <div className="flex flex-wrap gap-3 items-center">
            <button className="btn-primary" onClick={exportBackup}>Download Backup</button>
            <label className="btn-secondary cursor-pointer">
              Restore Backup
              <input type="file" accept="application/json" className="hidden" onChange={restoreBackup} />
            </label>
          </div>
        </div>
      )}

      {!isAdmin && <div className="card p-5 text-sm text-gray-600">You have billing staff access. Company settings and user management are available to administrators only.</div>}
    </div>
  );
}
