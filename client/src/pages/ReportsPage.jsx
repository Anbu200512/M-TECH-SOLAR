import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { fmtMoney, fmtDate } from '../utils/format';

function downloadCSV(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [tab, setTab] = useState('sales');
  const [range, setRange] = useState('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = { range, from, to };
      const endpoints = { sales: '/reports/sales', gst: '/reports/gst', outstanding: '/reports/outstanding', products: '/reports/product-sales', expenses: '/reports/expenses' };
      const { data: res } = await api.get(endpoints[tab], { params });
      setData(res.data);
    } catch { toast.error('Failed to load report'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [tab, range]);

  const exportCSV = () => {
    if (!data) return;
    if (tab === 'sales') downloadCSV('sales-report.csv', (data.invoices||[]).map(i => ({ invoiceNumber:i.invoiceNumber, date:fmtDate(i.invoiceDate), customer:i.customerSnapshot?.name, total:i.grandTotal, paid:i.amountPaid, balance:i.balanceAmount, status:i.paymentStatus })));
    if (tab === 'gst') downloadCSV('gst-report.csv', (data.rows||[]).map(r => ({ invoiceNumber:r.invoiceNumber, date:fmtDate(r.invoiceDate), customer:r.customerSnapshot?.name, taxable:r.taxableAmount, cgst:r.cgstTotal, sgst:r.sgstTotal, igst:r.igstTotal, tax:r.taxTotal, total:r.grandTotal })));
    if (tab === 'outstanding') downloadCSV('outstanding-report.csv', (data.items||[]).map(i => ({ invoiceNumber:i.invoiceNumber, date:fmtDate(i.invoiceDate), customer:i.customerSnapshot?.name, total:i.grandTotal, paid:i.amountPaid, balance:i.balanceAmount, status:i.paymentStatus })));
    if (tab === 'products') downloadCSV('product-sales-report.csv', (data.rows||[]).map(r => ({ product:r.name, hsn:r.hsnCode, qty:r.qty, taxable:r.taxable, tax:r.tax, total:r.total })));
    if (tab === 'expenses') downloadCSV('expense-report.csv', (data.items||[]).map(i => ({ date:fmtDate(i.date), title:i.title, category:i.category, amount:i.amount, method:i.paymentMethod })));
  };

  const printReport = () => window.print();

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-gray-800">Sales Reports</h1><p className="text-sm text-gray-500">Business reports with date filters and exports.</p></div>
        <div className="flex gap-2 no-print">
          <button className="btn-secondary" onClick={exportCSV}>Export CSV</button>
          <button className="btn-secondary" onClick={printReport}>Print / PDF</button>
        </div>
      </div>

      <div className="card p-4 flex flex-col xl:flex-row gap-3 no-print">
        <div className="flex flex-wrap gap-2">
          {[
            ['sales','Sales'],['gst','GST Summary'],['outstanding','Outstanding'],['products','Product Sales'],['expenses','Expenses']
          ].map(([k,l]) => (
            <button key={k} className={`btn ${tab===k?'btn-primary':'btn-secondary'}`} onClick={()=>setTab(k)}>{l}</button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 xl:ml-auto w-full xl:w-auto">
          <select className="input w-full" value={range} onChange={e=>setRange(e.target.value)}>
            <option value="today">Today</option><option value="week">This Week</option><option value="month">This Month</option><option value="year">This Year</option><option value="">Custom</option>
          </select>
          <input type="date" className="input w-full" value={from} onChange={e=>setFrom(e.target.value)} />
          <input type="date" className="input w-full" value={to} onChange={e=>setTo(e.target.value)} />
          <button className="btn-secondary justify-center w-full" onClick={load}>Apply</button>
        </div>
      </div>

      <div className="card p-5 print-area">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-gray-800 capitalize">{tab === 'gst' ? 'GST Summary Report' : tab === 'products' ? 'Product Sales Report' : tab + ' Report'}</h2>
          <p className="text-sm text-gray-500">M TECH SOLAR {from || to ? `(${from || '...'} to ${to || '...'})` : `(${range || 'custom'} range)`}</p>
        </div>

        {loading && <div className="py-8 text-center text-gray-500">Loading...</div>}

        {!loading && tab === 'sales' && data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
              {[['Total Sales', data.summary.totalSales],['Collected', data.summary.totalCollected],['Pending', data.summary.totalPending],['Discounts', data.summary.totalDiscount],['Tax', data.summary.totalTax]].map(([l,v])=>(
                <div key={l} className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">{l}</div><div className="font-semibold text-gray-800">{fmtMoney(v)}</div></div>
              ))}
            </div>
            <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Invoice</th><th className="table-th">Date</th><th className="table-th">Customer</th><th className="table-th">Total</th><th className="table-th">Paid</th><th className="table-th">Balance</th><th className="table-th">Status</th></tr></thead>
              <tbody className="divide-y">{(data.invoices||[]).map(i=>(<tr key={i._id}><td className="table-td">{i.invoiceNumber}</td><td className="table-td">{fmtDate(i.invoiceDate)}</td><td className="table-td">{i.customerSnapshot?.name}</td><td className="table-td">{fmtMoney(i.grandTotal)}</td><td className="table-td">{fmtMoney(i.amountPaid)}</td><td className="table-td">{fmtMoney(i.balanceAmount)}</td><td className="table-td">{i.paymentStatus}</td></tr>))}</tbody>
            </table></div>
          </>
        )}

        {!loading && tab === 'gst' && data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
              {[['Taxable', data.summary.taxable],['CGST', data.summary.cgst],['SGST', data.summary.sgst],['IGST', data.summary.igst],['Total Tax', data.summary.totalTax],['Grand Total', data.summary.grandTotal]].map(([l,v])=>(
                <div key={l} className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">{l}</div><div className="font-semibold text-gray-800">{fmtMoney(v)}</div></div>
              ))}
            </div>
            <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Invoice</th><th className="table-th">Date</th><th className="table-th">Customer</th><th className="table-th">Taxable</th><th className="table-th">CGST</th><th className="table-th">SGST</th><th className="table-th">IGST</th><th className="table-th">Total</th></tr></thead>
              <tbody className="divide-y">{(data.rows||[]).map(r=>(<tr key={r._id}><td className="table-td">{r.invoiceNumber}</td><td className="table-td">{fmtDate(r.invoiceDate)}</td><td className="table-td">{r.customerSnapshot?.name}</td><td className="table-td">{fmtMoney(r.taxableAmount)}</td><td className="table-td">{fmtMoney(r.cgstTotal)}</td><td className="table-td">{fmtMoney(r.sgstTotal)}</td><td className="table-td">{fmtMoney(r.igstTotal)}</td><td className="table-td">{fmtMoney(r.grandTotal)}</td></tr>))}</tbody>
            </table></div>
          </>
        )}

        {!loading && tab === 'outstanding' && data && (
          <>
            <div className="bg-amber-50 border border-amber-100 rounded-lg p-4 mb-4"><div className="text-sm text-amber-800">Total Outstanding</div><div className="text-2xl font-bold text-amber-900">{fmtMoney(data.total)}</div></div>
            <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Invoice</th><th className="table-th">Date</th><th className="table-th">Customer</th><th className="table-th">Total</th><th className="table-th">Paid</th><th className="table-th">Balance</th></tr></thead>
              <tbody className="divide-y">{(data.items||[]).map(i=>(<tr key={i._id}><td className="table-td">{i.invoiceNumber}</td><td className="table-td">{fmtDate(i.invoiceDate)}</td><td className="table-td">{i.customerSnapshot?.name}</td><td className="table-td">{fmtMoney(i.grandTotal)}</td><td className="table-td">{fmtMoney(i.amountPaid)}</td><td className="table-td font-medium text-amber-700">{fmtMoney(i.balanceAmount)}</td></tr>))}</tbody>
            </table></div>
          </>
        )}

        {!loading && tab === 'products' && data && (
          <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Product</th><th className="table-th">HSN</th><th className="table-th">Qty Sold</th><th className="table-th">Taxable</th><th className="table-th">Tax</th><th className="table-th">Total</th></tr></thead>
            <tbody className="divide-y">{(data.rows||[]).map((r,idx)=>(<tr key={idx}><td className="table-td">{r.name}</td><td className="table-td">{r.hsnCode||'-'}</td><td className="table-td">{r.qty}</td><td className="table-td">{fmtMoney(r.taxable)}</td><td className="table-td">{fmtMoney(r.tax)}</td><td className="table-td font-medium">{fmtMoney(r.total)}</td></tr>))}</tbody>
          </table></div>
        )}

        {!loading && tab === 'expenses' && data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">Total Expenses</div><div className="font-semibold text-gray-800">{fmtMoney(data.summary.total)}</div></div>
              <div className="bg-gray-50 rounded-lg p-3"><div className="text-xs text-gray-500">Count</div><div className="font-semibold text-gray-800">{data.summary.count}</div></div>
            </div>
            <div className="overflow-x-auto"><table className="min-w-full"><thead className="bg-gray-50"><tr><th className="table-th">Date</th><th className="table-th">Title</th><th className="table-th">Category</th><th className="table-th">Method</th><th className="table-th">Amount</th></tr></thead>
              <tbody className="divide-y">{(data.items||[]).map(i=>(<tr key={i._id}><td className="table-td">{fmtDate(i.date)}</td><td className="table-td">{i.title}</td><td className="table-td">{i.category}</td><td className="table-td">{i.paymentMethod}</td><td className="table-td">{fmtMoney(i.amount)}</td></tr>))}</tbody>
            </table></div>
          </>
        )}
      </div>
    </div>
  );
}
