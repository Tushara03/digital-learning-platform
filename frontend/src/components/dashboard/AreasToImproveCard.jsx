import React from 'react';
import { Lightbulb, AlertCircle, CheckCircle2, ArrowRight, Bot } from 'lucide-react';

export const AreasToImproveCard = ({ progress, onNavigateSubject, onOpenTutor, onOpenHomework }) => {
  const items = progress?.areasToImprove || [];
  const hasSufficientData = Boolean(progress?.hasSufficientData);

  return (
    <div className="glass-panel" style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Lightbulb size={17} color="var(--accent-orange)" />
          <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#FFFFFF', margin: 0 }}>
            Areas to Improve
          </h3>
        </div>
        <span className="badge-pill badge-glass" style={{ fontSize: '11px' }}>
          Based on your real performance
        </span>
      </div>

      {!hasSufficientData ? (
        <div
          className="glass-panel-nested"
          style={{ padding: '22px', borderRadius: '18px', textAlign: 'center' }}
        >
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '14px' }}>
            Complete a few lessons, unit quizzes, or homework activities to unlock personalized suggestions showing which subjects and topics need extra practice.
          </p>
          <button
            type="button"
            className="btn-accent"
            onClick={() => onNavigateSubject?.()}
            style={{ padding: '9px 18px', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <span>Explore Subjects</span>
            <ArrowRight size={14} />
          </button>
        </div>
      ) : items.length === 0 ? (
        <div
          className="glass-panel-nested"
          style={{ padding: '20px', borderRadius: '18px', display: 'flex', alignItems: 'center', gap: '12px' }}
        >
          <CheckCircle2 size={22} color="#10B981" style={{ flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', marginBottom: '3px' }}>
              Great Learning Momentum!
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>
              All your attempted quizzes meet strong passing standards and you have no overdue homework. Keep going to master more units!
            </p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {items.map((item, idx) => {
            const isHomework = String(item.metric || '').toLowerCase().includes('homework');
            const badgeColor =
              item.priority === 'high'
                ? { bg: 'rgba(239, 68, 68, 0.16)', color: '#FCA5A5', border: 'rgba(239, 68, 68, 0.35)' }
                : item.priority === 'medium'
                ? { bg: 'rgba(247, 163, 54, 0.16)', color: '#FBBF24', border: 'rgba(247, 163, 54, 0.35)' }
                : { bg: 'rgba(43, 209, 199, 0.14)', color: '#2BD1C7', border: 'rgba(43, 209, 199, 0.35)' };

            return (
              <div
                key={`${item.subjectCode}_${item.topic}_${idx}`}
                className="glass-panel-nested"
                style={{ padding: '14px 16px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="badge-pill badge-cyan" style={{ fontSize: '10.5px' }}>
                      {item.subjectName}
                    </span>
                    <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>
                      {item.topic}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      background: badgeColor.bg,
                      color: badgeColor.color,
                      border: `1px solid ${badgeColor.border}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <AlertCircle size={11} /> {item.metric}
                  </span>
                </div>

                <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  {item.suggestion}
                </p>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '2px' }}>
                  {isHomework ? (
                    <button
                      type="button"
                      onClick={() => onOpenHomework?.()}
                      style={{ background: 'transparent', border: 'none', color: 'var(--accent-lime)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      Open Homework <ArrowRight size={12} />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigateSubject?.(item.subjectCode)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--accent-lime)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        Practice {item.subjectName} <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTutor?.(item.subjectCode)}
                        style={{ background: 'transparent', border: 'none', color: 'var(--accent-cyan)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Bot size={12} /> Ask AI Tutor
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
