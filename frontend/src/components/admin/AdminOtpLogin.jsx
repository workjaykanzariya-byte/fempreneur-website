import React, { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function AdminOtpLogin({ apiPrefix, onAuthSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [countdown, setCountdown] = useState(0);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const t = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleSendOtp = async () => {
    const clean = identifier.trim();
    if (!clean) {
      setError('Please enter your registered email address or mobile number.');
      return;
    }

    setSending(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiPrefix}/api/admin/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean, email: clean }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || 'Failed to send OTP.');
        return;
      }

      setOtpDigits(['', '', '', '']);
      setCountdown(Number(json.data?.resendAfterSeconds || 30));
      setNotice(json.message || '4-digit verification code sent.');
      setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch {
      setError('Network error while sending OTP. Please try again.');
    } finally {
      setSending(false);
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
      for (let i = 0; i < digits.length && index + i < 4; i += 1) {
        next[index + i] = digits[i];
      }
      setOtpDigits(next);
      inputRefs.current[Math.min(3, index + digits.length)]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digits;
      return next;
    });
    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', ''];
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    inputRefs.current[Math.min(3, pasted.length)]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const clean = identifier.trim();
    const code = otpDigits.join('');
    if (!clean) {
      setError('Please enter your registered email address or mobile number.');
      return;
    }
    if (code.length !== 4) {
      setError('Please enter the 4-digit verification code.');
      return;
    }

    setVerifying(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${apiPrefix}/api/admin/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean, email: clean, otp: code }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.data?.token) {
        setError(json.message || 'Invalid or expired verification code.');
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
      setNotice('Verified! Opening Peers...');
      onAuthSuccess?.(json.data);
    } catch {
      setError('Network error while verifying code. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const codeComplete = otpDigits.join('').length === 4;

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        background: 'radial-gradient(circle at top, #1F1235 0%, #0D0B14 65%, #08070D 100%)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          background: '#13111C',
          borderRadius: '18px',
          padding: '28px 26px',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div style={{ marginBottom: '22px' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#F9FAFB', letterSpacing: '0.02em' }}>
            FEMPRENEUR <span style={{ color: '#C084FC' }}>ADMIN</span>
          </div>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              borderRadius: '10px',
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(248, 113, 113, 0.35)',
              color: '#FCA5A5',
              fontSize: '0.82rem',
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
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.14)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              color: '#6EE7B7',
              fontSize: '0.82rem',
              fontWeight: 600,
              marginBottom: '16px',
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{notice}</span>
          </div>
        )}

        <form onSubmit={handleVerifyOtp} style={{ display: 'grid', gap: '18px' }}>
          <div>
            <label
              htmlFor="fem-admin-otp-identifier"
              style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#E5E7EB', marginBottom: '8px' }}
            >
              Email or Mobile Number
            </label>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input
                id="fem-admin-otp-identifier"
                type="text"
                autoFocus
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter email or mobile number"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  background: '#1C1A27',
                  color: '#F9FAFB',
                  fontSize: '0.92rem',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                disabled={sending || countdown > 0}
                onClick={handleSendOtp}
                style={{
                  padding: '12px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  background: countdown > 0 ? '#374151' : 'linear-gradient(135deg, #C084FC 0%, #A855F7 100%)',
                  color: countdown > 0 ? '#9CA3AF' : '#111827',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: sending || countdown > 0 ? 'not-allowed' : 'pointer',
                  whiteSpace: 'nowrap',
                  boxShadow: countdown > 0 ? 'none' : '0 0 20px rgba(168, 85, 247, 0.45)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {sending && <Loader2 size={15} className="animate-spin" />}
                <span>{sending ? 'Sending...' : countdown > 0 ? `Resend (${countdown}s)` : 'Send OTP'}</span>
              </button>
            </div>
            <div style={{ marginTop: '7px', fontSize: '0.78rem', color: '#9CA3AF' }}>
              Enter your registered email address or international mobile number.
            </div>
          </div>

          <div>
            <label
              style={{ display: 'block', fontSize: '0.88rem', fontWeight: 700, color: '#E5E7EB', marginBottom: '8px' }}
            >
              Enter Verification Code
            </label>
            <div
              onPaste={handleOtpPaste}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', maxWidth: '340px' }}
            >
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => { inputRefs.current[idx] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  aria-label={`Verification code digit ${idx + 1}`}
                  style={{
                    width: '100%',
                    height: '52px',
                    textAlign: 'center',
                    fontSize: '1.3rem',
                    fontWeight: 700,
                    color: '#F9FAFB',
                    borderRadius: '10px',
                    border: digit ? '1.5px solid #C084FC' : '1px solid rgba(255, 255, 255, 0.14)',
                    background: '#1C1A27',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              ))}
            </div>
            <div style={{ marginTop: '7px', fontSize: '0.78rem', color: '#9CA3AF' }}>
              Enter the 4-digit verification code sent to your email or WhatsApp.
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={verifying || !codeComplete}
              style={{
                padding: '12px 22px',
                borderRadius: '10px',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                background: codeComplete ? 'linear-gradient(135deg, #A855F7 0%, #7E22CE 100%)' : '#2B2B36',
                color: codeComplete ? '#FFFFFF' : '#D1D5DB',
                fontWeight: 700,
                fontSize: '0.92rem',
                cursor: verifying || !codeComplete ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {verifying && <Loader2 size={16} className="animate-spin" />}
              <span>{verifying ? 'Verifying...' : 'Verify & Login'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
