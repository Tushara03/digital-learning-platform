import React, { useState, useEffect, useCallback } from 'react';
import { ProgressStatsCard } from '../components/dashboard/ProgressStatsCard';
import { DailyProgressAndStreakCard } from '../components/dashboard/DailyProgressAndStreakCard';
import { ActivityAnalyticsCard } from '../components/dashboard/ActivityAnalyticsCard';
import { AreasToImproveCard } from '../components/dashboard/AreasToImproveCard';
import { LearningBreakdownCard } from '../components/dashboard/LearningBreakdownCard';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export const StudentDashboard = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  const [progress, setProgress] = useState(null);

  const loadDashboardData = useCallback(async () => {
    const classId = currentUser?.classId || 'c1';
    const data = await api.getDashboardProgress(classId, currentUser?.id);
    setProgress(data);
  }, [currentUser?.classId, currentUser?.id]);

  useEffect(() => {
    loadDashboardData();
    const onFocus = () => loadDashboardData();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadDashboardData]);

  return (
    <div>
      {/* Student Header Summary */}
      {currentUser?.className && (
        <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge-pill badge-lime">{currentUser.className} ({currentUser.classStd || currentUser.className})</span>
            {currentUser.rollNumber && (
              <span className="badge-pill badge-cyan">Roll No: {currentUser.rollNumber}</span>
            )}
            <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Welcome back, {currentUser.name || 'Student'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('selectClass')}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--accent-cyan)',
              fontSize: '12px',
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Change Class
          </button>
        </div>
      )}

      {/* TOP ROW: Course Progress | Daily Progress & Streak | Weekly Mon-Sun Chart */}
      <div className="dashboard-grid-top">
        <ProgressStatsCard progress={progress} />
        <DailyProgressAndStreakCard
          progress={progress}
          onStartLearning={() => onNavigate && onNavigate('subjects')}
        />
        <ActivityAnalyticsCard progress={progress} />
      </div>

      {/* BOTTOM ROW: Areas to Improve | Real 8-Subject Mastery */}
      <div className="dashboard-grid-bottom">
        <AreasToImproveCard
          progress={progress}
          onNavigateSubject={(subjectCode) => {
            if (!onNavigate) return;
            if (subjectCode) onNavigate('subjectUnits', { subjectCode });
            else onNavigate('subjects');
          }}
          onOpenTutor={(subjectCode) => onNavigate && onNavigate('tutor', { subjectCode })}
          onOpenHomework={() => onNavigate && onNavigate('homework')}
        />
        <LearningBreakdownCard
          subjectProgress={progress?.subjectProgress || []}
          onSelectSubject={(subjectCode) => onNavigate && onNavigate('subjectUnits', { subjectCode })}
        />
      </div>
    </div>
  );
};
