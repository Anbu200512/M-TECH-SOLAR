import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, FileText, CreditCard, Users, Package, Tags, Boxes, Wallet, BarChart3, Settings, LogOut, Menu, Sun, ChevronLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NavItem = ({ to, icon: Icon, label, collapsed, end }) => (
  <NavLink to={to} end={end} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-brand-800 text-white' : 'text-gray-300 hover:bg-brand-800/60 hover:text-white'}`}>
    <Icon size={18} className="shrink-0" />
    {!collapsed && <span>{label}</span>}
  </NavLink>
);

const Section = ({ label, collapsed }) => !collapsed ? <div className="px-3 pt-4 pb-1 text-[11px] font-semibold tracking-wider text-brand-200/70 uppercase">{label}</div> : <div className="pt-3" />;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const SidebarContent = (
    <div className="h-full flex flex-col bg-brand-900 text-white">
      <div className="px-4 py-4 border-b border-brand-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-brand-700 flex items-center justify-center shrink-0">
          <Sun className="text-yellow-300" size={22} />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-wide leading-tight">M TECH SOLAR</div>
            <div className="text-[11px] text-brand-200">Billing Software</div>
          </div>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto no-scrollbar px-2 py-2 space-y-1">
        <Section label="Dashboard" collapsed={collapsed} />
        <NavItem to="/" end icon={LayoutDashboard} label="Dashboard" collapsed={collapsed} />
        <Section label="Billing" collapsed={collapsed} />
        <NavItem to="/billing/new" icon={FilePlus2} label="Create New Bill" collapsed={collapsed} />
        <NavItem to="/invoices" icon={FileText} label="All Invoices" collapsed={collapsed} />
        <NavItem to="/payments" icon={CreditCard} label="Payment History" collapsed={collapsed} />
        <Section label="Management" collapsed={collapsed} />
        <NavItem to="/customers" icon={Users} label="Customers" collapsed={collapsed} />
        <NavItem to="/products" icon={Package} label="Products" collapsed={collapsed} />
        <NavItem to="/categories" icon={Tags} label="Categories" collapsed={collapsed} />
        <NavItem to="/stock" icon={Boxes} label="Stock Management" collapsed={collapsed} />
        <Section label="Business" collapsed={collapsed} />
        <NavItem to="/expenses" icon={Wallet} label="Expenses" collapsed={collapsed} />
        <NavItem to="/reports" icon={BarChart3} label="Sales Reports" collapsed={collapsed} />
        <Section label="Settings" collapsed={collapsed} />
        <NavItem to="/settings" icon={Settings} label="Company & Settings" collapsed={collapsed} />
      </nav>
      <div className="p-3 border-t border-brand-800">
        {!collapsed && <div className="px-2 py-2 mb-2 text-xs text-brand-200">
          <div className="font-medium text-white truncate">{user?.name}</div>
          <div className="truncate">{user?.role === 'ADMIN' ? 'Administrator' : 'Billing Staff'}</div>
        </div>}
        <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:bg-red-600/20 hover:text-red-200">
          <LogOut size={18} /> {!collapsed && 'Logout'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8f7]">
      {/* Mobile overlay */}
      {mobileOpen && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <aside className={`fixed top-0 left-0 h-full z-40 transition-all duration-200 ${collapsed ? 'w-20' : 'w-64'} hidden lg:block no-print`}>
        {SidebarContent}
        <button onClick={() => setCollapsed(v => !v)} className="absolute -right-3 top-20 w-6 h-6 bg-white border border-gray-200 rounded-full flex items-center justify-center text-gray-500 hover:text-brand-800 shadow-sm">
          <ChevronLeft size={14} className={`transition-transform ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </aside>
      <aside className={`fixed top-0 left-0 h-full z-40 w-64 transform transition-transform lg:hidden no-print ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {SidebarContent}
      </aside>

      <div className={`${collapsed ? 'lg:pl-20' : 'lg:pl-64'} transition-all duration-200`}>
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-gray-200 no-print">
          <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button className="lg:hidden p-2 rounded-lg hover:bg-gray-100" onClick={() => setMobileOpen(true)}><Menu size={20} /></button>
              <div>
                <div className="text-sm font-semibold text-gray-800">M TECH SOLAR</div>
                <div className="text-xs text-gray-500 hidden sm:block">Solar products billing & management</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:block text-right">
                <div className="text-sm font-medium text-gray-800">{user?.name}</div>
                <div className="text-xs text-gray-500">{user?.role === 'ADMIN' ? 'Administrator' : 'Billing Staff'}</div>
              </div>
              <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center font-semibold text-sm">
                {(user?.name || 'U').slice(0,1).toUpperCase()}
              </div>
            </div>
          </div>
        </header>
        <main className="p-3 sm:p-6 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
