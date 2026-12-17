import React, { useState, useEffect } from 'react';
import { BarChart3, Users, ClipboardCheck, Award } from 'lucide-react';
import { api } from '../services/api';

export const AdminReportsPage = () => {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await api.getAdminReportsOverview();
        setOverview(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const classStats = overview?.classes || [];
  const subjectStats = overview?.subjects || [];

  return (
    <div>
      {/* Banner */}
      <div className="glass-panel" style={{ padding: '24px 30px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
          <span className="badge-pill badge-lime">Academic Analytics</span>
          <span className="badge-pill badge-glass">Live Classroom Data</span>
        </div>
        <h1 style={{ fontSize: '22px', fontWeight: 600, color: '#FFFFFF' }}>Performance &amp; Mastery Reports</h1>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Actual student enrollment, quiz mastery, and homework submissions across Classes 1 to 7.
        </p>

        {/* Real Summary Counters */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px', marginTop: '18px' }}>
          <div className="glass-panel-nested" style={{ padding: '14px 16px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users size={18} color="var(--accent-lime)" />
            <div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>{overview?.totalStudents ?? 0}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Registered Students</div>
            </div>
          </div>
          <div className="glass-panel-nested" style={{ padding: '14px 16px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BarChart3 size={18} color="var(--accent-cyan)" />
            <div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>{overview?.totalQuizAttempts ?? 0}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Quiz Attempts</div>
            </div>
          </div>
          <div className="glass-panel-nested" style={{ padding: '14px 16px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ClipboardCheck size={18} color="var(--accent-orange)" />
            <div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>{overview?.totalHomeworkSubmissions ?? 0}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Homework Submitted</div>
            </div>
          </div>
          <div className="glass-panel-nested" style={{ padding: '14px 16px', borderRadius: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Award size={18} color="#10B981" />
            <div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>{overview?.totalReviewedSubmissions ?? 0}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Homework Graded</div>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Loading classroom analytics...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px' }}>
          {/* Class Progress Breakdown */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', marginBottom: '16px' }}>
              Class-Wise Average Completion
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {classStats.map((cls) => (
                <div key={cls.classId}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '6px' }}>
                    <span style={{ fontWeight: 500, color: '#FFFFFF' }}>
                      {cls.className} ({cls.studentCount} {cls.studentCount === 1 ? 'student' : 'students'})
                    </span>
                    <span style={{ color: 'var(--accent-lime)', fontWeight: 600 }}>{cls.averageProgress}%</span>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '9999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${cls.averageProgress}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, var(--accent-lime), var(--accent-cyan))',
                        borderRadius: '9999px'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Subject Insights */}
          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', marginBottom: '16px' }}>
              Subject Activity &amp; Quiz Averages
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {subjectStats.map((subj) => (
                <div key={subj.subjectCode} className="glass-panel-nested" style={{ padding: '12px 14px', borderRadius: '14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px', gap: '8px' }}>
                    <span style={{ fontSize: '13px', color: '#FFFFFF', fontWeight: 500 }}>{subj.subjectName}</span>
                    <span className="badge-pill badge-cyan" style={{ fontSize: '10.5px' }}>
                      {subj.averageScore !== null ? `Avg ${subj.averageScore}%` : 'No quiz attempts yet'}
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {subj.completionsCount} unit completions • {subj.attemptsCount} quiz attempts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
