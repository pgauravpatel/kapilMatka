import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { apiError } from '../services/api';

export default function LoginPage() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.username || !form.password) {
      setError('All fields are required.');
      return;
    }
    setLoading(true);
    try {
      const authenticatedUser = await login(form);
      const defaultPath = authenticatedUser.role === 'marketOwner'
        ? '/market-owner'
        : ['admin', 'superadmin'].includes(authenticatedUser.role) ? '/admin' : '/account';
      nav(location.state?.from?.pathname || defaultPath, { replace: true });
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-wrap" style={{ maxWidth: 420 }}>
      <div className="panel">
        <h1 style={{ textAlign: 'center' }}>Login</h1>
        {error && <p style={{ color: '#b00020' }}>{error}</p>}
        <form onSubmit={submit}>
          <label>
            Username
            <input
              className="input"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
          </label>
          <label>
            Password
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          <button
            className="primary-btn"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
        <p style={{ textAlign: 'center' }}>
          New user?{' '}
          <Link to="/register">
            <b>Register</b>
          </Link>
        </p>
        <p style={{ textAlign: 'center' }}>
          <Link to="/forgot-password"><b>Forgot password?</b></Link>
        </p>
      </div>
    </main>
  );
}