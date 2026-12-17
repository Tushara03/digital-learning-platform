import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Mail,
  Hash,
  GraduationCap,
  KeyRound,
  Send,
  CheckCircle2,
  AlertCircle,
  BadgeCheck,
  ShieldCheck
} from 'lucide-react';
import { api } from '../../services/api';

export const StudentSettingsModal = ({ isOpen, onClose, student }) => {
  const [sendingReset, setSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setResetFeedback(null);
      setSendingReset(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !student) return null;

  const handleSendResetLink = async () => {
    setResetFeedback(null);
    setSendingReset(true);
    try {
      const res = await api.requestPasswordReset(student.email || '');
      if (res.success) {
        setResetFeedback({
          type: 'success',
          message: res.message || `A secure password reset link has been sent to ${student.email}.`
        });
      } else {
        setResetFeedback({
          type: 'error',
          message: res.message || 'Unable to send reset link right now. Please try again.'
        });
      }
    } finally {
      setSendingReset(false);
    }
  };

  const profileRows = [
    {
      label: 'Full Name',
      value: student.name || 'Student',
      icon: User,
      accent: '#A3E635'
    },
    {
      label: 'Registered Email',
      value: student.email || 'Not available',
      icon: Mail,
      accent: '#22D3EE'
    },
    {
      label: 'USN (University Serial Number)',
      value: student.usn || 'Assigned on registration',
      icon: BadgeCheck,
      accent: '#A78BFA',
      mono: true
    },
    {
      label: 'Class',
      value: student.className
        ? `${student.className}${student.classStd ? ` (${student.classStd})` : ''}`
        : student.classStd || 'Not Selected',
      icon: GraduationCap,
      accent: '#F59E0B'
    },
    {
      label: 'Roll Number',
      value: student.rollNumber || 'Assigned on registration',
      icon: Hash,
      accent: '#34D399',
      mono: true
    }
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(6, 10, 18, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '520px',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: '24px',
          padding: '24px',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <img
              src={
                student.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
              }
              alt={student.name || 'Student'}
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '2px solid rgba(163, 230, 53, 0.5)'
              }}
            />
            <div>
              <h2
                id="student-settings-title"
                style={{ fontSize: '18px', fontWeight: 700, color: '#FFFFFF', margin: 0 }}
              >
                Student Settings
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Account profile, permanent ID &amp; password security
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Student Settings"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#D1D5DB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Profile Details */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            marginBottom: '20px'
          }}
        >
          {profileRows.map((row) => {
            const Icon = row.icon;
            return (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  background: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid rgba(255, 255, 255, 0.08)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '10px',
                      background: `${row.accent}1A`,
                      color: row.accent,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Icon size={15} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {row.label}
                    </div>
                    <div
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 600,
                        color: '#FFFFFF',
                        fontFamily: row.mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : 'inherit',
                        wordBreak: 'break-word'
                      }}
                    >
                      {row.value}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Forgot Password Section */}
        <div
          style={{
            padding: '16px',
            borderRadius: '16px',
            background: 'rgba(34, 211, 238, 0.06)',
            border: '1px solid rgba(34, 211, 238, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <KeyRound size={16} color="#22D3EE" />
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF' }}>
              Forgot Password / Reset Password
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: '0 0 12px' }}>
            Need a new password? We will email a secure, single-use reset link (valid for 30 minutes) to{' '}
            <strong style={{ color: '#FFFFFF' }}>{student.email}</strong>.
          </p>

          {resetFeedback && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '12px',
                marginBottom: '12px',
                background:
                  resetFeedback.type === 'success'
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(239, 68, 68, 0.14)',
                border:
                  resetFeedback.type === 'success'
                    ? '1px solid rgba(16, 185, 129, 0.35)'
                    : '1px solid rgba(239, 68, 68, 0.35)',
                color: resetFeedback.type === 'success' ? '#6EE7B7' : '#FCA5A5',
                fontSize: '12.5px',
                lineHeight: 1.45
              }}
            >
              {resetFeedback.type === 'success' ? (
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              ) : (
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              )}
              <span>{resetFeedback.message}</span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-dim)' }}>
              <ShieldCheck size={13} color="#A3E635" />
              <span>Protected by secure token verification</span>
            </div>

            <button
              type="button"
              onClick={handleSendResetLink}
              disabled={sendingReset}
              className="btn-lime"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                fontSize: '12.5px',
                fontWeight: 600,
                opacity: sendingReset ? 0.7 : 1,
                cursor: sendingReset ? 'wait' : 'pointer'
              }}
            >
              <Send size={14} />
              {sendingReset ? 'Sending Reset Link...' : 'Send Password Reset Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
