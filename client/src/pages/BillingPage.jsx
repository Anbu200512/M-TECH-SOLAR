import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Trash2, Search, UserPlus, Save, Printer, Download, Share2, X } from 'lucide-react';
import api from '../services/api';
import Modal from '../components/Modal';
import { fmtMoney } from '../utils/format';
import { useAuth } from '../context/AuthContext';

const emptyItem = () => ({ product: '', name: '', hsnCode: '', unit: 'Piece', qty: 1, rate: 0, discountPercent: 0, discountAmount: 0, gstPercent: 0, stockQty: null });

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function calcTotals(items, overallDiscountPercent, overallDiscountAmount, taxMode, isInterState) {
  const computed = items.map((it) => {
    const qty = Number(it.qty || 0);
    const rate = Number(it.rate || 0);
    const gstPercent = Number(it.gstPercent || 0);
    const base = qty * rate;
    let discAmt = Number(it.discountAmount || 0);
    const discPct = Number(it.discountPercent || 0);
    if (!discAmt && discPct) discAmt = (base * discPct) / 100;
    if (discAmt > base) discAmt = base;
    const afterDiscount = base - discAmt;
    let taxableAmount, taxAmount, lineTotal;
    if (taxMode === 'INCLUSIVE') {
      taxableAmount = gstPercent ? afterDiscount / (1 + gstPercent / 100) : afterDiscount;
      taxAmount = afterDiscount - taxableAmount;
      lineTotal = afterDiscount;
    } else {
      taxableAmount = afterDiscount;
      taxAmount = (taxableAmount * gstPercent) / 100;
      lineTotal = taxableAmount + taxAmount;
    }
    return { ...it, base, discountAmount: round2(discAmt), taxableAmount: round2(taxableAmount), taxAmount: round2(taxAmount), lineTotal: round2(lineTotal), cgstAmount: isInterState ? 0 : round2(taxAmount/2), sgstAmount: isInterState ? 0 : round2(taxAmount - round2(taxAmount/2)), igstAmount: isInterState ? round2(taxAmount) : 0 };
  });
  const subTotal = round2(computed.reduce((s,i)=>s+i.base,0));
  const itemDiscount = round2(computed.reduce((s,i)=>s+i.discountAmount,0));
  const taxableBeforeOverall = round2(computed.reduce((s,i)=>s+i.taxableAmount,0));
  let overallAmt = Number(overallDiscountAmount || 0);
  const overallPct = Number(overallDiscountPercent || 0);
  if (!overallAmt && overallPct) overallAmt = (taxableBeforeOverall * overallPct) / 100;
  overallAmt = round2(Math.min(overallAmt, taxableBeforeOverall));
  let remaining = overallAmt;
  const adjusted = computed.map((item, index) => {
    const share = overallAmt > 0 && taxableBeforeOverall > 0 ? (index === computed.length - 1 ? remaining : round2((item.taxableAmount / taxableBeforeOverall) * overallAmt)) : 0;
    remaining = round2(remaining - share);
    const taxableAmount = round2(Math.max(0, item.taxableAmount - share));
    const gstPercent = Number(item.gstPercent || 0);
    const taxAmount = round2((taxableAmount * gstPercent) / 100);
    const cgstAmount = isInterState ? 0 : round2(taxAmount/2);
    const sgstAmount = isInterState ? 0 : round2(taxAmount - cgstAmount);
    const igstAmount = isInterState ? taxAmount : 0;
    return { ...item, taxableAmount, taxAmount, cgstAmount, sgstAmount, igstAmount, lineTotal: round2(taxableAmount + taxAmount) };
  });
  const taxableAmount = round2(adjusted.reduce((s,i)=>s+i.taxableAmount,0));
  const cgstTotal = round2(adjusted.reduce((s,i)=>s+i.cgstAmount,0));
  const sgstTotal = round2(adjusted.reduce((s,i)=>s+i.sgstAmount,0));
  const igstTotal = round2(adjusted.reduce((s,i)=>s+i.igstAmount,0));
  const taxTotal = round2(cgstTotal+sgstTotal+igstTotal);
  const rawGrand = round2(taxableAmount + taxTotal);
  const grandTotal = round2(Math.round(rawGrand));
  const roundOff = round2(grandTotal - rawGrand);
  return { items: adjusted, subTotal, itemDiscountTotal: round2(itemDiscount + overallAmt), overallDiscountAmount: overallAmt, taxableAmount, cgstTotal, sgstTotal, igstTotal, taxTotal, roundOff, grandTotal };
}

export default function BillingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const [settings, setSettings] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [walkIn, setWalkIn] = useState({ name: 'Walk-in Customer', mobile: '', address: '', state: 'Tamil Nadu', gstin: '' });
  const [useWalkIn, setUseWalkIn] = useState(false);
  const [items, setItems] = useState([emptyItem()]);
  const [overallDiscountPercent, setOverallDiscountPercent] = useState(0);
  const [overallDiscountAmount, setOverallDiscountAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0,10));
  const [dueDate, setDueDate] = useState('');
  const [initialPayment, setInitialPayment] = useState({ amount: 0, method: 'CASH', reference: '', paymentDate: new Date().toISOString().slice(0,10) });
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name:'', mobile:'', address:'', city:'', district:'', state:'Tamil Nadu', pincode:'', gstin:'', customerType:'INDIVIDUAL' });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [sRes, cRes, pRes] = await Promise.all([
          api.get('/settings'),
          api.get('/customers', { params: { limit: 200 } }),
          api.get('/products', { params: { limit: 500, status: 'ACTIVE' } })
        ]);
        setSettings(sRes.data.data);
        setCustomers(cRes.data.data.items || []);
        setProducts(pRes.data.data.items || []);
        setNotes(sRes.data.data?.invoice?.defaultNotes || '');
        setTerms(sRes.data.data?.invoice?.defaultTerms || '');
        if (id) {
          const invRes = await api.get(`/invoices/${id}`);
          const inv = invRes.data.data.invoice;
          if (inv.status !== 'DRAFT') { toast.error('Only draft invoices can be edited'); navigate('/invoices'); return; }
          if (inv.customer?._id || inv.customer) {
            setSelectedCustomer(inv.customer?._id ? inv.customer : { _id: inv.customer, ...inv.customerSnapshot });
            setUseWalkIn(false);
          } else {
            setUseWalkIn(true);
            setWalkIn({ name: inv.customerSnapshot?.name || 'Walk-in Customer', mobile: inv.customerSnapshot?.mobile || '', address: inv.customerSnapshot?.address || '', state: inv.customerSnapshot?.state || 'Tamil Nadu', gstin: inv.customerSnapshot?.gstin || '' });
          }
          setItems(inv.items.map(it => ({ product: it.product || '', name: it.name, hsnCode: it.hsnCode || '', unit: it.unit || 'Piece', qty: it.qty, rate: it.rate, discountPercent: it.discountPercent || 0, discountAmount: it.discountAmount || 0, gstPercent: it.gstPercent || 0, stockQty: null })));
          setOverallDiscountPercent(inv.overallDiscountPercent || 0);
          setOverallDiscountAmount(inv.overallDiscountAmount || 0);
          setNotes(inv.notes || '');
          setTerms(inv.terms || '');
          setInvoiceDate(inv.invoiceDate ? String(inv.invoiceDate).slice(0,10) : new Date().toISOString().slice(0,10));
          setDueDate(inv.dueDate ? String(inv.dueDate).slice(0,10) : '');
        }
      } catch (e) { toast.error('Failed to load billing data'); }
      finally { setLoading(false); }
    };
    load();
  }, [id, navigate]);

  const taxMode = settings?.invoice?.taxMode || 'EXCLUSIVE';
  const companyState = settings?.state || 'Tamil Nadu';
  const customerState = useWalkIn ? walkIn.state : (selectedCustomer?.state || companyState);
  const isInterState = (customerState || '').trim().toLowerCase() !== (companyState || '').trim().toLowerCase() && (customerState || '').trim() !== '';
  const totals = useMemo(() => calcTotals(items, overallDiscountPercent, overallDiscountAmount, taxMode, isInterState), [items, overallDiscountPercent, overallDiscountAmount, taxMode, isInterState]);

  const filteredCustomers = customers.filter(c => {
    const q = customerQuery.toLowerCase();
    if (!q) return true;
    return (c.name || '').toLowerCase().includes(q) || (c.mobile || '').includes(q);
  }).slice(0, 8);

  const filteredProducts = products.filter(p => {
    const q = productQuery.toLowerCase();
    if (!q) return true;
    return (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q) || (p.categoryName || '').toLowerCase().includes(q);
  }).slice(0, 8);

  const addProduct = (p) => {
    setItems(prev => {
      const idx = prev.findIndex(it => it.product === p._id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Number(next[idx].qty || 0) + 1 };
        return next;
      }
      return [...prev.filter(it => it.name || it.product), { product: p._id, name: p.name, hsnCode: p.hsnCode || '', unit: p.unit || 'Piece', qty: 1, rate: p.sellingPrice || 0, discountPercent: 0, discountAmount: 0, gstPercent: p.gstPercent || 0, stockQty: p.stockQty }];
    });
    setProductQuery('');
  };

  const updateItem = (index, patch) => setItems(prev => prev.map((it, i) => i === index ? { ...it, ...patch } : it));
  const removeItem = (index) => setItems(prev => prev.length === 1 ? [emptyItem()] : prev.filter((_, i) => i !== index));

  const buildPayload = (action) => ({
    customerId: useWalkIn ? null : (selectedCustomer?._id || null),
    walkInCustomer: useWalkIn ? walkIn : undefined,
    items: items.filter(it => it.name && Number(it.qty) > 0).map(it => ({
      product: it.product || null, name: it.name, hsnCode: it.hsnCode, unit: it.unit, qty: Number(it.qty), rate: Number(it.rate), discountPercent: Number(it.discountPercent||0), discountAmount: Number(it.discountAmount||0), gstPercent: Number(it.gstPercent||0)
    })),
    overallDiscountPercent: Number(overallDiscountPercent || 0),
    overallDiscountAmount: Number(overallDiscountAmount || 0),
    notes, terms, invoiceDate, dueDate: dueDate || null, taxMode, action,
    initialPayment: action === 'FINALIZE' && Number(initialPayment.amount) > 0 ? { ...initialPayment, amount: Number(initialPayment.amount) } : undefined
  });

  const validateBeforeSave = () => {
    const validItems = items.filter(it => it.name && Number(it.qty) > 0);
    if (validItems.length === 0) { toast.error('Add at least one product'); return false; }
    for (const it of validItems) {
      if (Number(it.qty) <= 0) { toast.error(`Invalid quantity for ${it.name}`); return false; }
      if (Number(it.rate) < 0) { toast.error(`Invalid rate for ${it.name}`); return false; }
    }
    if (Number(initialPayment.amount) > totals.grandTotal + 0.01) { toast.error('Received amount cannot exceed grand total'); return false; }
    return true;
  };

  const saveInvoice = async (action, { printAfter = false, downloadAfter = false } = {}) => {
    if (!validateBeforeSave()) return null;
    setSaving(true);
    try {
      const payload = buildPayload(action);
      const res = id ? await api.put(`/invoices/${id}`, payload) : await api.post('/invoices', payload);
      const inv = res.data.data;
      toast.success(res.data.message || 'Saved');
      if (downloadAfter) {
        const pdf = await api.get(`/invoices/${inv._id}/pdf`, { responseType: 'blob' });
        const url = window.URL.createObjectURL(pdf.data);
        const a = document.createElement('a'); a.href = url; a.download = `${inv.invoiceNumber}.pdf`; a.click(); window.URL.revokeObjectURL(url);
      }
      if (printAfter) {
        const pdf = await api.get(`/invoices/${inv._id}/pdf`, { responseType: 'blob' });
        const url = window.URL.createObjectURL(pdf.data);
        const w = window.open(url);
        if (w) w.onload = () => w.print();
      }
      navigate(`/invoices/${inv._id}`);
      return inv;
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to save invoice');
      return null;
    } finally { setSaving(false); }
  };

  const handleShare = async () => {
    if (!id) { toast('Save the invoice first to share it.'); return; }
    const url = `${window.location.origin}/invoices/${id}`;
    if (navigator.share) { try { await navigator.share({ title: `Invoice`, text: 'M TECH SOLAR Invoice', url }); } catch {} }
    else { await navigator.clipboard.writeText(url); toast.success('Invoice link copied'); }
  };

  const createCustomer = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/customers', newCustomer);
      const c = data.data;
      setCustomers(prev => [c, ...prev]);
      setSelectedCustomer(c);
      setUseWalkIn(false);
      setShowCustomerModal(false);
      setNewCustomer({ name:'', mobile:'', address:'', city:'', district:'', state:'Tamil Nadu', pincode:'', gstin:'', customerType:'INDIVIDUAL' });
      toast.success('Customer added');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to add customer'); }
  };

  if (loading) return <div className="py-10 text-center text-gray-500">Loading billing screen...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{id ? 'Edit Draft Invoice' : 'Create New Bill'}</h1>
          <p className="text-sm text-gray-500">Fast billing for M TECH SOLAR. GST is calculated automatically.</p>
        </div>
        <button className="btn-secondary" onClick={() => { if (confirm('Clear the form?')) window.location.reload(); }}><X size={16}/> Clear</button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-semibold text-gray-800">1. Customer</h2>
            <div className="flex gap-2">
              <button className={`btn ${!useWalkIn ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setUseWalkIn(false)}>Existing</button>
              <button className={`btn ${useWalkIn ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setUseWalkIn(true); setSelectedCustomer(null); }}>Walk-in</button>
            </div>
          </div>
          {!useWalkIn ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" placeholder="Search customer by name or mobile..." value={customerQuery} onChange={e => setCustomerQuery(e.target.value)} />
                </div>
                <button className="btn-secondary" onClick={() => setShowCustomerModal(true)}><UserPlus size={16}/> Add New</button>
              </div>
              {customerQuery && (
                <div className="border rounded-lg divide-y max-h-48 overflow-auto">
                  {filteredCustomers.map(c => (
                    <button key={c._id} className="w-full text-left px-3 py-2 hover:bg-gray-50" onClick={() => { setSelectedCustomer(c); setCustomerQuery(''); }}>
                      <div className="text-sm font-medium text-gray-800">{c.name}</div>
                      <div className="text-xs text-gray-500">{c.mobile} {c.city ? `• ${c.city}` : ''}</div>
                    </button>
                  ))}
                  {filteredCustomers.length === 0 && <div className="px-3 py-2 text-sm text-gray-500">No customers found.</div>}
                </div>
              )}
              {selectedCustomer ? (
                <div className="bg-brand-50 border border-brand-100 rounded-lg p-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-gray-800">{selectedCustomer.name}</div>
                    <div className="text-sm text-gray-600">{selectedCustomer.mobile}{selectedCustomer.email ? ` • ${selectedCustomer.email}` : ''}</div>
                    <div className="text-sm text-gray-600">{[selectedCustomer.address, selectedCustomer.city, selectedCustomer.state].filter(Boolean).join(', ')}</div>
                    {selectedCustomer.gstin && <div className="text-xs text-gray-500 mt-1">GSTIN: {selectedCustomer.gstin}</div>}
                  </div>
                  <button className="text-sm text-red-600 hover:underline" onClick={() => setSelectedCustomer(null)}>Remove</button>
                </div>
              ) : <div className="text-sm text-gray-500">No customer selected. You can also use Walk-in.</div>}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="label">Customer Name</label><input className="input" value={walkIn.name} onChange={e=>setWalkIn({...walkIn,name:e.target.value})} /></div>
              <div><label className="label">Mobile</label><input className="input" value={walkIn.mobile} onChange={e=>setWalkIn({...walkIn,mobile:e.target.value})} /></div>
              <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={walkIn.address} onChange={e=>setWalkIn({...walkIn,address:e.target.value})} /></div>
              <div><label className="label">State</label><input className="input" value={walkIn.state} onChange={e=>setWalkIn({...walkIn,state:e.target.value})} placeholder="Tamil Nadu" /></div>
              <div><label className="label">GSTIN (optional)</label><input className="input" value={walkIn.gstin} onChange={e=>setWalkIn({...walkIn,gstin:e.target.value})} /></div>
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Invoice Details</h2>
          <div className="space-y-3">
            <div><label className="label">Invoice Date</label><input type="date" className="input" value={invoiceDate} onChange={e=>setInvoiceDate(e.target.value)} /></div>
            <div><label className="label">Due Date (optional)</label><input type="date" className="input" value={dueDate} onChange={e=>setDueDate(e.target.value)} /></div>
            <div className="bg-gray-50 rounded-lg p-3 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Tax Mode</span><span className="font-medium">{taxMode === 'INCLUSIVE' ? 'Inclusive' : 'Exclusive'}</span></div>
              <div className="flex justify-between mt-1"><span className="text-gray-500">Supply Type</span><span className="font-medium">{isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}</span></div>
              <div className="flex justify-between mt-1"><span className="text-gray-500">Company State</span><span className="font-medium">{companyState}</span></div>
            </div>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-gray-800 mb-4">2. Products</h2>
        <div className="relative mb-3 max-w-xl">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Search product by name / SKU / code..." value={productQuery} onChange={e => setProductQuery(e.target.value)} />
          {productQuery && (
            <div className="absolute z-10 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-64 overflow-auto">
              {filteredProducts.map(p => (
                <button key={p._id} className="w-full text-left px-3 py-2 hover:bg-gray-50 border-b last:border-b-0" onClick={() => addProduct(p)}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-gray-800">{p.name}</div>
                      <div className="text-xs text-gray-500">{p.sku || 'No SKU'} • {p.categoryName || 'Uncategorized'} • GST {p.gstPercent}%</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-gray-800">{fmtMoney(p.sellingPrice)}</div>
                      <div className={`text-xs ${Number(p.stockQty) <= Number(p.minStockLevel) ? 'text-amber-600' : 'text-gray-500'}`}>Stock: {p.stockQty}</div>
                    </div>
                  </div>
                </button>
              ))}
              {filteredProducts.length === 0 && <div className="px-3 py-2 text-sm text-gray-500">No products found.</div>}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-th">Product</th>
                <th className="table-th">HSN</th>
                <th className="table-th">Qty</th>
                <th className="table-th">Rate</th>
                <th className="table-th">Disc %</th>
                <th className="table-th">GST %</th>
                <th className="table-th">Taxable</th>
                <th className="table-th">Total</th>
                <th className="table-th"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((it, idx) => {
                const calc = totals.items[idx] || {};
                return (
                  <tr key={idx}>
                    <td className="table-td min-w-[220px]">
                      <input className="input" value={it.name} onChange={e=>updateItem(idx,{name:e.target.value})} placeholder="Product name" />
                      {it.stockQty !== null && Number(it.qty) > Number(it.stockQty) && <div className="text-xs text-amber-600 mt-1">Qty exceeds stock ({it.stockQty})</div>}
                    </td>
                    <td className="table-td"><input className="input w-24" value={it.hsnCode} onChange={e=>updateItem(idx,{hsnCode:e.target.value})} /></td>
                    <td className="table-td"><input type="number" min="0" step="1" className="input w-20" value={it.qty} onChange={e=>updateItem(idx,{qty:e.target.value})} /></td>
                    <td className="table-td"><input type="number" min="0" step="0.01" className="input w-28" value={it.rate} onChange={e=>updateItem(idx,{rate:e.target.value})} disabled={!isAdmin && !!it.product} /></td>
                    <td className="table-td"><input type="number" min="0" step="0.01" className="input w-20" value={it.discountPercent} onChange={e=>updateItem(idx,{discountPercent:e.target.value, discountAmount:0})} /></td>
                    <td className="table-td"><input type="number" min="0" step="0.01" className="input w-20" value={it.gstPercent} onChange={e=>updateItem(idx,{gstPercent:e.target.value})} /></td>
                    <td className="table-td font-medium">{fmtMoney(calc.taxableAmount || 0)}</td>
                    <td className="table-td font-semibold">{fmtMoney(calc.lineTotal || 0)}</td>
                    <td className="table-td"><button className="p-2 text-red-500 hover:bg-red-50 rounded" onClick={()=>removeItem(idx)}><Trash2 size={16}/></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3">
          <button className="btn-secondary" onClick={() => setItems(prev => [...prev, emptyItem()])}><Plus size={16}/> Add Item</button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">3. Payment & Notes</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="label">Amount Received (on finalize)</label><input type="number" min="0" step="0.01" className="input" value={initialPayment.amount} onChange={e=>setInitialPayment({...initialPayment, amount:e.target.value})} /></div>
            <div><label className="label">Payment Method</label>
              <select className="input" value={initialPayment.method} onChange={e=>setInitialPayment({...initialPayment, method:e.target.value})}>
                <option value="CASH">Cash</option><option value="UPI">UPI</option><option value="GPAY">Google Pay</option><option value="PHONEPE">PhonePe</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="OTHER">Other</option>
              </select>
            </div>
            <div><label className="label">Payment Date</label><input type="date" className="input" value={initialPayment.paymentDate} onChange={e=>setInitialPayment({...initialPayment, paymentDate:e.target.value})} /></div>
            <div><label className="label">Reference / Note</label><input className="input" value={initialPayment.reference} onChange={e=>setInitialPayment({...initialPayment, reference:e.target.value})} placeholder="UTR / remark" /></div>
          </div>
          <div className="mt-3"><label className="label">Notes</label><textarea className="input" rows={2} value={notes} onChange={e=>setNotes(e.target.value)} /></div>
          <div className="mt-3"><label className="label">Terms & Conditions</label><textarea className="input" rows={2} value={terms} onChange={e=>setTerms(e.target.value)} /></div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">4. Bill Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span className="font-medium">{fmtMoney(totals.subTotal)}</span></div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-gray-600">Overall Discount %</span>
              <input type="number" min="0" step="0.01" className="input w-28" value={overallDiscountPercent} onChange={e=>{setOverallDiscountPercent(e.target.value); setOverallDiscountAmount(0);}} />
            </div>
            <div className="flex justify-between"><span className="text-gray-600">Total Discount</span><span className="font-medium">{fmtMoney(totals.itemDiscountTotal)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Taxable Amount</span><span className="font-medium">{fmtMoney(totals.taxableAmount)}</span></div>
            {!isInterState ? (<>
              <div className="flex justify-between"><span className="text-gray-600">CGST</span><span className="font-medium">{fmtMoney(totals.cgstTotal)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">SGST</span><span className="font-medium">{fmtMoney(totals.sgstTotal)}</span></div>
            </>) : (
              <div className="flex justify-between"><span className="text-gray-600">IGST</span><span className="font-medium">{fmtMoney(totals.igstTotal)}</span></div>
            )}
            <div className="flex justify-between"><span className="text-gray-600">Round Off</span><span className="font-medium">{fmtMoney(totals.roundOff)}</span></div>
            <div className="border-t pt-2 flex justify-between text-base"><span className="font-semibold text-gray-800">Grand Total</span><span className="font-bold text-brand-800">{fmtMoney(totals.grandTotal)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Amount Received</span><span className="font-medium text-green-700">{fmtMoney(initialPayment.amount || 0)}</span></div>
            <div className="flex justify-between"><span className="text-gray-600">Balance</span><span className="font-semibold text-amber-700">{fmtMoney(Math.max(0, totals.grandTotal - Number(initialPayment.amount || 0)))}</span></div>
          </div>
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button disabled={saving} className="btn-secondary justify-center" onClick={() => saveInvoice('DRAFT')}><Save size={16}/> Save Draft</button>
            <button disabled={saving} className="btn-primary justify-center" onClick={() => saveInvoice('FINALIZE')}>Generate Invoice</button>
            <button disabled={saving} className="btn-secondary justify-center" onClick={() => saveInvoice('FINALIZE', { printAfter: true })}><Printer size={16}/> Save & Print</button>
            <button disabled={saving} className="btn-secondary justify-center" onClick={() => saveInvoice('FINALIZE', { downloadAfter: true })}><Download size={16}/> Download PDF</button>
            <button disabled={saving} className="btn-secondary justify-center" onClick={handleShare}><Share2 size={16}/> Share</button>
          </div>
          <p className="text-xs text-gray-500 mt-3">* Totals are recalculated on the server. Stock is reduced only when finalized.</p>
        </div>
      </div>

      {showCustomerModal && (
        <Modal title="Add New Customer" onClose={() => setShowCustomerModal(false)} wide>
          <form onSubmit={createCustomer} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="label">Name *</label><input className="input" value={newCustomer.name} onChange={e=>setNewCustomer({...newCustomer,name:e.target.value})} required /></div>
            <div><label className="label">Mobile *</label><input className="input" value={newCustomer.mobile} onChange={e=>setNewCustomer({...newCustomer,mobile:e.target.value})} required /></div>
            <div><label className="label">Email</label><input className="input" value={newCustomer.email||''} onChange={e=>setNewCustomer({...newCustomer,email:e.target.value})} /></div>
            <div><label className="label">Customer Type</label><select className="input" value={newCustomer.customerType} onChange={e=>setNewCustomer({...newCustomer,customerType:e.target.value})}><option value="INDIVIDUAL">Individual</option><option value="BUSINESS">Business</option></select></div>
            <div className="sm:col-span-2"><label className="label">Address</label><input className="input" value={newCustomer.address} onChange={e=>setNewCustomer({...newCustomer,address:e.target.value})} /></div>
            <div><label className="label">City</label><input className="input" value={newCustomer.city} onChange={e=>setNewCustomer({...newCustomer,city:e.target.value})} /></div>
            <div><label className="label">District</label><input className="input" value={newCustomer.district} onChange={e=>setNewCustomer({...newCustomer,district:e.target.value})} /></div>
            <div><label className="label">State</label><input className="input" value={newCustomer.state} onChange={e=>setNewCustomer({...newCustomer,state:e.target.value})} /></div>
            <div><label className="label">Pincode</label><input className="input" value={newCustomer.pincode} onChange={e=>setNewCustomer({...newCustomer,pincode:e.target.value})} /></div>
            <div className="sm:col-span-2"><label className="label">GSTIN</label><input className="input" value={newCustomer.gstin} onChange={e=>setNewCustomer({...newCustomer,gstin:e.target.value})} /></div>
            <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
              <button type="button" className="btn-secondary" onClick={()=>setShowCustomerModal(false)}>Cancel</button>
              <button type="submit" className="btn-primary">Save Customer</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
