import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Smartphone, Globe } from 'lucide-react';

const APP_ADMIN_URL = import.meta.env.VITE_APP_ADMIN_URL || '/admin/app/dashboard';

export default function AppWebSwitcher({ collapsed = false, currentMode, onModeChange }) {
  const navigate = useNavigate();
  const location = useLocation();

  const isWebActive = currentMode
    ? currentMode === 'web'
    : !location.pathname.startsWith('/admin/app');

  return (
    <div style={{
      padding: collapsed ? '4px' : '4px',
      margin: collapsed ? '4px 6px' : '6px 14px 12px',
      background: 'rgba(255, 255, 255, 0.08)',
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      display: 'flex',
      alignItems: 'center',
      gap: '4px'
    }}>
      <button
        type="button"
        onClick={() => {
          if (onModeChange) {
            onModeChange('app');
          } else if (APP_ADMIN_URL.startsWith('http')) {
            window.location.href = APP_ADMIN_URL;
          } else {
            navigate(APP_ADMIN_URL);
          }
        }}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          padding: '8px 10px',
          borderRadius: '9px',
          fontSize: '0.82rem',
          fontWeight: !isWebActive ? 700 : 600,
          cursor: 'pointer',
          border: 'none',
          transition: 'all 0.2s ease',
          background: !isWebActive ? 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' : 'transparent',
          color: !isWebActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.72)',
          boxShadow: !isWebActive ? '0 2px 10px rgba(124, 58, 237, 0.45)' : 'none',
        }}
        title="Mobile App Admin"
      >
        <Smartphone size={15} />
        {!collapsed && <span>App</span>}
      </button>

      <button
        type="button"
        onClick={() => {
          if (onModeChange) {
            onModeChange('web');
          } else {
            navigate('/admin/web');
          }
        }}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          padding: '8px 10px',
          borderRadius: '9px',
          fontSize: '0.82rem',
          fontWeight: isWebActive ? 700 : 600,
          cursor: 'pointer',
          border: 'none',
          transition: 'all 0.2s ease',
          background: isWebActive ? 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' : 'transparent',
          color: isWebActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.72)',
          boxShadow: isWebActive ? '0 2px 10px rgba(124, 58, 237, 0.45)' : 'none',
        }}
        title="Website Management"
      >
        <Globe size={15} />
        {!collapsed && <span>Web</span>}
      </button>
    </div>
  );
}
