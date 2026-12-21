import React, { useState, useEffect, useRef } from 'react';
import { ShieldCheck, Mail, Loader2, AlertCircle, CheckCircle2, RefreshCw, ArrowLeft } from 'lucide-react';

export default function AdminOtpLogin({ apiPrefix, onAuthSuccess }) {
  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [email, setEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [countdown, setCountdown] = useState(0);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const t = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your registered admin email.');
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiPrefix}/api/admin/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to send OTP.');
        return;
      }

      setStep('otp');
      setOtpDigits(['', '', '', '', '', '']);
      setCountdown(Number(json.data?.resendAfterSeconds || 30));
      setNotice(json.message || 'OTP sent to your registered admin email.');
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch {
      setError('Network error while sending OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, rawVal) => {
    const digits = rawVal.replace(/\D/g, '');
    if (!digits) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < digits.length && index + i < 6; i += 1) {
        next[index + i] = digits[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(5, index + digits.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digits;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiPrefix}/api/admin/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), otp: code }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.token) {
        setError(json.message || 'Invalid or expired OTP.');
        return;
      }

      const { token, user } = json.data;
      localStorage.setItem('adminToken', token);
      localStorage.setItem('fem_token', token);
      if (user) {
        const serialized = JSON.stringify(user);
        localStorage.setItem('adminUser', serialized);
        localStorage.setItem('fem_user', serialized);
      }
      sessionStorage.setItem('fem_app_authed', '1');
      setNotice('OTP verified! Redirecting to Peers Management...');
      onAuthSuccess?.(json.data);
    } catch {
      setError('Network error while verifying OTP. Please try again.');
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
          maxWidth: '440px',
          background: '#FFFFFF',
          borderRadius: '22px',
          padding: '34px 28px',
          boxShadow: '0 24px 60px rgba(15, 2, 24, 0.42)',
          border: '1px solid rgba(233, 213, 255, 0.45)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <img
            src="/images/fempreneur-logo.png"
            alt="Fempreneur"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            style={{ height: '42px', width: 'auto', margin: '0 auto 10px', objectFit: 'contain' }}
          />
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#2D0438', letterSpacing: '-0.02em' }}>
            FEMPRENEUR ADMIN
          </div>
          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#6B7280' }}>
            {step === 'email'
              ? 'Sign in securely with a one-time verification code'
              : `Enter the 6-digit OTP sent to ${email.trim()}`}
          </p>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '12px',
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

        {notice && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '12px',
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              color: '#047857',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginBottom: '16px',
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{notice}</span>
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleSendOtp} style={{ display: 'grid', gap: '16px' }}>
            <div>
              <label
                htmlFor="fem-admin-otp-email"
                style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#374151', marginBottom: '6px' }}
              >
                Registered Admin Email
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#6A1B9A' }}
                />
                <input
                  id="fem-admin-otp-email"
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@fempreneur.club"
                  style={{
                    width: '100%',
                    padding: '12px 14px 12px 40px',
                    borderRadius: '12px',
                    border: '1.5px solid #D1D5DB',
                    fontSize: '0.94rem',
                    color: '#111827',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px 18px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: loading ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 10px 24px rgba(106, 27, 154, 0.28)',
                opacity: loading ? 0.8 : 1,
              }}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <Mail size={18} />}
              <span>{loading ? 'Sending OTP...' : 'Send OTP'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: '18px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#374151', marginBottom: '10px', textAlign: 'center' }}>
                6-Digit Verification Code
              </label>
              <div
                onPaste={handleOtpPaste}
                style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px' }}
              >
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => { inputRefs.current[idx] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    aria-label={`OTP digit ${idx + 1}`}
                    style={{
                      width: '100%',
                      height: '50px',
                      textAlign: 'center',
                      fontSize: '1.25rem',
                      fontWeight: 800,
                      color: '#2D0438',
                      borderRadius: '12px',
                      border: digit ? '2px solid #6A1B9A' : '1.5px solid #D1D5DB',
                      background: digit ? '#FAF5FF' : '#FFFFFF',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otpDigits.join('').length !== 6}
              style={{
                width: '100%',
                padding: '12px 18px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #6A1B9A 0%, #9333EA 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: loading ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 10px 24px rgba(106, 27, 154, 0.28)',
                opacity: loading || otpDigits.join('').length !== 6 ? 0.72 : 1,
              }}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
              <span>{loading ? 'Verifying...' : 'Verify & Authorize Login'}</span>
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.82rem' }}>
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setError('');
                  setNotice('');
                  setOtpDigits(['', '', '', '', '', '']);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#6B7280',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: 0,
                }}
              >
                <ArrowLeft size={14} /> Change Email
              </button>

              <button
                type="button"
                disabled={loading || countdown > 0}
                onClick={() => handleSendOtp()}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: countdown > 0 ? '#9CA3AF' : '#6A1B9A',
                  fontWeight: 700,
                  cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: 0,
                }}
              >
                <RefreshCw size={13} />
                <span>{countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
