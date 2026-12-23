import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import { loginApi } from '../../services/api';

const getStoredAdminToken = () =>
  localStorage.getItem('adminToken') ||
  localStorage.getItem('fem_token') ||
  localStorage.getItem('token') ||
  localStorage.getItem('authToken') ||
  '';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Admin Login | Fempreneur';
    if (getStoredAdminToken()) {
      navigate('/admin', { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await loginApi({
        email: email.trim(),
        password,
      });
      if (res?.data?.token) {
        localStorage.setItem('fem_token', res.data.token);
        localStorage.setItem('adminToken', res.data.token);
        if (res.data.user) {
          const serialized = JSON.stringify(res.data.user);
          localStorage.setItem('fem_user', serialized);
          localStorage.setItem('adminUser', serialized);
        }
        navigate('/admin', { replace: true });
      } else {
        setError(res?.message || 'Invalid credentials.');
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        background: 'radial-gradient(circle at top right, #4A0E5C 0%, #2D0438 48%, #180220 100%)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          background: '#FFFFFF',
          borderRadius: '20px',
          padding: '32px 28px',
          boxShadow: '0 24px 60px rgba(15, 2, 24, 0.42)',
          border: '1px solid rgba(233, 213, 255, 0.45)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <img
            src="/images/fempreneur-logo.png"
            alt="Fempreneur"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            style={{ height: '40px', width: 'auto', margin: '0 auto 10px', objectFit: 'contain' }}
          />
          <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#2D0438', letterSpacing: '-0.02em' }}>
            FEMPRENEUR ADMIN
          </div>
          <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: '#6B7280' }}>
            Sign in to access the Admin Dashboard
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#B91C1C',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: '16px',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '15px' }}>
          <div>
            <label htmlFor="admin-login-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#374151', marginBottom: '6px' }}>
              Admin Email
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#6A1B9A' }} />
              <input
                id="admin-login-email"
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@fempreneur.club"
                style={{ width: '100%', padding: '11px 13px 11px 38px', borderRadius: '10px', border: '1.5px solid #D1D5DB', fontSize: '0.92rem', color: '#111827', boxSizing: 'border-box', outline: 'none' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-login-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#374151', marginBottom: '6px' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#6A1B9A' }} />
              <input
                id="admin-login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={{ width: '100%', padding: '11px 13px 11px 38px', borderRadius: '10px', border: '1.5px solid #D1D5DB', fontSize: '0.92rem', color: '#111827', boxSizing: 'border-box', outline: 'none' }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '12px 16px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)',
              color: '#FFFFFF',
              fontWeight: 700,
              fontSize: '0.94rem',
              cursor: loading ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 10px 24px rgba(106, 27, 154, 0.28)',
              marginTop: '4px',
            }}
          >
            {loading ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />}
            <span>{loading ? 'Signing in...' : 'Sign In to Admin Panel'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
