import React from 'react';
import { BookOpen, CheckCircle2, ClipboardCheck } from 'lucide-react';

export const ProgressStatsCard = ({ progress }) => {
  const overall = progress?.overall || {};
  const pct = overall.percentage ?? 0;
  const lessonsCount = overall.completedLessonsCount ?? 0;
  const quizzesCount = overall.passedQuizzesCount ?? 0;
  const homeworkCount = overall.submittedHomeworkCount ?? 0;
  const pendingHw = overall.pendingHomeworkCount ?? 0;

  const totalDone = lessonsCount + quizzesCount + homeworkCount;
  const lessonsShare = totalDone > 0 ? Math.round((lessonsCount / totalDone) * 100) : 0;
  const quizzesShare = totalDone > 0 ? Math.round((quizzesCount / totalDone) * 100) : 0;
  const hwShare = totalDone > 0 ? Math.max(0, 100 - lessonsShare - quizzesShare) : 0;

  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)', margin: 0 }}>
            Course Progress
          </h3>
          <span className="badge-pill badge-glass" style={{ fontSize: '10.5px' }}>
            {overall.completedUnitsCount || 0} / {overall.totalUnits || 200} Units
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '18px' }}>
          <span style={{ fontSize: '38px', fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.5px' }}>
            {pct}%
          </span>
          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
            {overall.completedActivitiesTotal || 0} of {overall.totalAvailableActivities || 200} activities completed
          </span>
        </div>

        {/* Real Activity Share Bar */}
        <div style={{ marginBottom: '6px' }}>
          <div style={{ display: 'flex', height: '7px', borderRadius: '9999px', overflow: 'hidden', gap: '3px', background: 'rgba(255, 255, 255, 0.08)' }}>
            {totalDone > 0 ? (
              <>
                {lessonsCount > 0 && (
                  <div style={{ width: `${lessonsShare}%`, background: 'var(--accent-lime)', borderRadius: '9999px' }} />
                )}
                {quizzesCount > 0 && (
                  <div style={{ width: `${quizzesShare}%`, background: 'var(--accent-cyan)', borderRadius: '9999px' }} />
                )}
                {homeworkCount > 0 && (
                  <div style={{ width: `${hwShare}%`, background: 'var(--accent-orange)', borderRadius: '9999px' }} />
                )}
              </>
            ) : null}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '10.5px', color: 'var(--text-dim)' }}>
            <span>Lessons {lessonsShare}%</span>
            <span>Quizzes {quizzesShare}%</span>
            <span>Homework {hwShare}%</span>
          </div>
        </div>
      </div>

      {/* 3 Real Stat Boxes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '18px' }}>
        <div
          className="glass-panel-nested"
          style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', borderRadius: '16px' }}
        >
          <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'var(--accent-lime)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '7px', color: '#0F141C' }}>
            <BookOpen size={14} strokeWidth={2.4} />
          </div>
          <span style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF' }}>{lessonsCount}</span>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>Lessons Done</span>
        </div>

        <div
          className="glass-panel-nested"
          style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', borderRadius: '16px' }}
        >
          <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '7px', color: '#072422' }}>
            <CheckCircle2 size={15} strokeWidth={2.5} />
          </div>
          <span style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF' }}>{quizzesCount}</span>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>Quizzes Passed</span>
        </div>

        <div
          className="glass-panel-nested"
          style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', borderRadius: '16px' }}
        >
          <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'var(--accent-orange)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '7px', color: '#1A1206' }}>
            <ClipboardCheck size={14} strokeWidth={2.4} />
          </div>
          <span style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF' }}>{homeworkCount}</span>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {pendingHw > 0 ? `${pendingHw} Pending HW` : 'Homework Done'}
          </span>
        </div>
      </div>
    </div>
  );
};
