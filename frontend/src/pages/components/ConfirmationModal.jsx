import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';

const ConfirmationModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  confirmText = 'Confirm', 
  cancelText = 'Cancel',
  type = 'warning' // warning, danger, success, info
}) => {
  const getIcon = () => {
    switch(type) {
      case 'danger':
        return <AlertCircle size={48} style={{ color: '#ef4444', marginBottom: '1rem' }} />;
      case 'success':
        return <CheckCircle size={48} style={{ color: '#10b981', marginBottom: '1rem' }} />;
      case 'warning':
        return <AlertCircle size={48} style={{ color: '#f59e0b', marginBottom: '1rem' }} />;
      default:
        return <AlertCircle size={48} style={{ color: '#6366f1', marginBottom: '1rem' }} />;
    }
  };

  const getButtonStyle = () => {
    switch(type) {
      case 'danger':
        return { background: '#ef4444' };
      case 'success':
        return { background: '#10b981' };
      default:
        return { background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' };
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1rem'
      }}
      onClick={onClose}
    >
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '400px',
          background: 'var(--bg-secondary, #ffffff)',
          border: '1px solid var(--border-color, #e2e8f0)',
          borderRadius: '24px',
          padding: '2rem',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
        }}
      >
        <div style={{ textAlign: 'center' }}>
          {getIcon()}
          <h2 style={{ fontSize: '1.5rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--text-primary, #1a1a1a)' }}>
            {title}
          </h2>
          <p style={{ color: 'var(--text-secondary, #666666)', marginBottom: '1.5rem', lineHeight: '1.5' }}>
            {message}
          </p>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '0.75rem',
                background: 'transparent',
                border: '1px solid var(--border-color, #e2e8f0)',
                borderRadius: '40px',
                color: 'var(--text-secondary, #666666)',
                fontSize: '0.95rem',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
              onMouseEnter={(e) => {
                e.target.style.borderColor = '#6366f1';
                e.target.style.color = '#6366f1';
              }}
              onMouseLeave={(e) => {
                e.target.style.borderColor = 'var(--border-color, #e2e8f0)';
                e.target.style.color = 'var(--text-secondary, #666666)';
              }}
            >
              {cancelText}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              style={{
                flex: 1,
                padding: '0.75rem',
                ...getButtonStyle(),
                color: 'white',
                border: 'none',
                borderRadius: '40px',
                fontSize: '0.95rem',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
              onMouseEnter={(e) => {
                if (type === 'danger') e.target.style.background = '#dc2626';
                else if (type === 'success') e.target.style.background = '#059669';
                else e.target.style.transform = 'scale(1.02)';
              }}
              onMouseLeave={(e) => {
                if (type === 'danger') e.target.style.background = '#ef4444';
                else if (type === 'success') e.target.style.background = '#10b981';
                else e.target.style.transform = 'scale(1)';
              }}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;