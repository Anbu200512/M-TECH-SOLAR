import { useEffect, useState } from 'react';
import { IndianRupee, FileText, Users, TrendingUp, AlertCircle, Wallet } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line } from 'recharts';
import api from '../services/api';
import { StatCard, Loading } from '../components/ui';
import { fmtMoney, fmtDate, paymentBadge, statusLabel } from '../utils/format';
import { Link } from 'react-router-dom';

export default function DashboardPage() {
  const [range, setRange] = useState('month');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get('/reports/dashboard', { params: { range } });
      setData(res.data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [range]);

  if (loading) return <Loading />;
  const c = data?.cards || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
          <p className="text-sm text-gray-500">M TECH SOLAR business overview</p>
        </div>
        <select className="input w-full sm:w-44" value={range} onChange={e => setRange(e.target.value)}>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
          <option value="year">This Year</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard icon={IndianRupee} label="Sales (Selected Period)" value={fmtMoney(c.totalSales)} sub={`Collected: ${fmtMoney(c.collected)}`} color="bg-brand-800" />
        <StatCard icon={FileText} label="Total Invoices" value={c.totalInvoices || 0} sub="In selected period" color="bg-emerald-600" />
        <StatCard icon={Users} label="Total Customers" value={c.totalCustomers || 0} sub="Active customers" color="bg-sky-600" />
        <StatCard icon={TrendingUp} label="Monthly Revenue" value={fmtMoney(c.monthlyRevenue)} sub="Selected period billed" color="bg-teal-700" />
        <StatCard icon={AlertCircle} label="Pending Payments" value={fmtMoney(c.pendingAmount)} sub={`${c.pendingCount || 0} invoice(s) pending`} color="bg-amber-600" />
        <StatCard icon={Wallet} label="Total Expenses" value={fmtMoney(c.totalExpenses)} sub="In selected period" color="bg-rose-600" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Monthly Sales ({new Date().getFullYear()})</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.monthlySales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="month" tick={{fontSize:12}} />
                <YAxis tick={{fontSize:12}} />
                <Tooltip formatter={(v) => fmtMoney(v)} />
                <Bar dataKey="sales" fill="#166534" radius={[4,4,0,0]} name="Sales" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Daily Sales (Last 14 Days)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.dailySales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="date" tick={{fontSize:11}} />
                <YAxis tick={{fontSize:12}} />
                <Tooltip formatter={(v) => fmtMoney(v)} />
                <Line type="monotone" dataKey="sales" stroke="#16a34a" strokeWidth={2} dot={false} name="Sales" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">Recent Invoices</h2>
            <Link to="/invoices" className="text-sm text-brand-700 hover:underline">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50"><tr>
                <th className="table-th">Invoice</th><th className="table-th">Customer</th><th className="table-th">Amount</th><th className="table-th">Status</th>
              </tr></thead>
              <tbody className="divide-y">
                {(data?.recentInvoices || []).map(inv => (
                  <tr key={inv._id} className="hover:bg-gray-50">
                    <td className="table-td"><Link to={`/invoices/${inv._id}`} className="text-brand-700 font-medium hover:underline">{inv.invoiceNumber}</Link><div className="text-xs text-gray-400">{fmtDate(inv.invoiceDate)}</div></td>
                    <td className="table-td">{inv.customerSnapshot?.name || '-'}</td>
                    <td className="table-td font-medium">{fmtMoney(inv.grandTotal)}</td>
                    <td className="table-td"><span className={`px-2 py-1 rounded-full text-xs font-medium ${paymentBadge(inv.paymentStatus)}`}>{statusLabel(inv.paymentStatus)}</span></td>
                  </tr>
                ))}
                {!data?.recentInvoices?.length && <tr><td className="table-td text-gray-500" colSpan={4}>No invoices yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="px-5 py-4 border-b"><h2 className="font-semibold text-gray-800">Top Selling Products</h2></div>
          <div className="p-5 space-y-3">
            {(data?.topProducts || []).map((p, i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{p.name}</div>
                  <div className="text-xs text-gray-500">Qty sold: {p.qty}</div>
                </div>
                <div className="text-sm font-semibold text-gray-700">{fmtMoney(p.amount)}</div>
              </div>
            ))}
            {!data?.topProducts?.length && <div className="text-sm text-gray-500">No sales data yet.</div>}
          </div>
          <div className="px-5 py-4 border-t">
            <h3 className="font-semibold text-gray-800 mb-3">Pending Payments</h3>
            <div className="space-y-2 max-h-56 overflow-auto">
              {(data?.pendingInvoices || []).map(inv => (
                <div key={inv._id} className="flex items-center justify-between text-sm gap-3">
                  <div className="min-w-0">
                    <Link to={`/invoices/${inv._id}`} className="text-brand-700 hover:underline font-medium">{inv.invoiceNumber}</Link>
                    <span className="text-gray-500"> - {inv.customerSnapshot?.name}</span>
                  </div>
                  <span className="text-amber-700 font-medium whitespace-nowrap">{fmtMoney(inv.balanceAmount)}</span>
                </div>
              ))}
              {!data?.pendingInvoices?.length && <div className="text-sm text-gray-500">No pending payments.</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
