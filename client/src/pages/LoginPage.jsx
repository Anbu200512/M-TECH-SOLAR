import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Lock, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(identifier, password);
      toast.success('Welcome to M TECH SOLAR');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-800 to-emerald-700 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 text-white">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/10 border border-white/20 mb-4">
            <Sun size={34} className="text-yellow-300" />
          </div>
          <h1 className="text-3xl font-bold tracking-wide">M TECH SOLAR</h1>
          <p className="text-brand-100 mt-1">Professional Billing Software</p>
        </div>
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-1">Sign in</h2>
          <p className="text-sm text-gray-500 mb-6">Enter your credentials to access the billing system.</p>
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label">Username or Email</label>
              <div className="relative">
                <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input className="input pl-10" value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="Enter username or email" required />
              </div>
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="password" className="input pl-10" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" required />
              </div>
            </div>
            <button disabled={loading} className="btn-primary w-full justify-center py-2.5">
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="mt-6 p-3 bg-gray-50 rounded-lg text-xs text-gray-500">
            <div className="font-medium text-gray-600 mb-1">Default admin (first run)</div>
            <div>Username: <span className="font-mono">admin</span> &nbsp; Password: <span className="font-mono">admin123</span></div>
          </div>
        </div>
        <p className="text-center text-brand-100/80 text-xs mt-6">© {new Date().getFullYear()} M TECH SOLAR, Villupuram</p>
      </div>
    </div>
  );
}
