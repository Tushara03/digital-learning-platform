import React from 'react';
import { Check, ChevronRight } from 'lucide-react';

export const LearningBreakdownCard = ({ subjectProgress = [], onSelectSubject }) => {
  return (
    <div
      className="glass-panel"
      style={{
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#FFFFFF', margin: 0 }}>
            Subject Mastery
          </h3>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>25 Units Each</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {subjectProgress.map((item) => (
            <button
              key={item.subjectCode}
              type="button"
              onClick={() => onSelectSubject?.(item.subjectCode)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 10px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                <div
                  style={{
                    color: item.completedCount > 0 ? (item.color || 'var(--accent-lime)') : 'var(--text-dim)',
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Check size={14} strokeWidth={2.8} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#E2E8F0', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.subjectName}
                  </span>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', display: 'block' }}>
                    {item.completedCount} / {item.totalUnits || 25} Units
                    {item.averageScore !== null && item.averageScore !== undefined ? ` • Avg ${item.averageScore}%` : ''}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: item.progressPercentage > 0 ? (item.color || 'var(--accent-lime)') : 'var(--text-dim)' }}>
                  {item.progressPercentage}%
                </span>
                <ChevronRight size={13} color="var(--text-dim)" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
