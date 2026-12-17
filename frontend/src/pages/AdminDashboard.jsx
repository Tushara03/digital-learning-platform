import React, { useState, useEffect, useCallback } from 'react';
import { Users, GraduationCap, BookOpen, CheckSquare, Clock, TrendingUp, Award, Plus, RefreshCw, Mail, Hash } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const CLASS_ITEMS = [1, 2, 3, 4, 5, 6, 7].map((num) => ({
  id: `c${num}`,
  num,
  name: `Class ${num}`,
}));

export const AdminDashboard = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [students, setStudents] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('c5');
  const [classStudents, setClassStudents] = useState([]);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [stats, setStats] = useState({
    studentsCount: 0,
    classesCount: 7,
    subjectsCount: 8,
    quizzesCount: 0,
    homeworkCount: 0,
    submissionsCount: 0,
  });

  const loadDashboardData = useCallback(async (classIdToLoad = selectedClassId) => {
    setLoadingRoster(true);
    try {
      const [allStudents, filteredClassStudents, quizzes, hw, subs] = await Promise.all([
        api.getStudents(),
        api.getStudents(classIdToLoad),
        api.getAllQuizzes(),
        api.getHomework(),
        api.getSubmissions(),
      ]);

      setStudents(allStudents);
      setClassStudents(
        filteredClassStudents.filter(
          (s) => String(s.classId || '').trim().toLowerCase() === classIdToLoad
        )
      );
      setStats({
        studentsCount: allStudents.length,
        classesCount: 7,
        subjectsCount: 8,
        quizzesCount: quizzes.length,
        homeworkCount: hw.length,
        submissionsCount: subs.length,
      });
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } finally {
      setLoadingRoster(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadDashboardData(selectedClassId);
    const intervalId = setInterval(() => {
      loadDashboardData(selectedClassId);
    }, 10000);
    const onFocus = () => loadDashboardData(selectedClassId);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [selectedClassId, loadDashboardData]);

  const handleSelectClass = (classId) => {
    setSelectedClassId(classId);
  };

  return (
    <div>
      {/* Admin Top Banner */}
      <div className="glass-panel" style={{ padding: '26px 30px', marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
              <span className="badge-pill badge-lime">Karnataka Rural Digital Learning Initiative</span>
              <span className="badge-pill badge-glass">Admin Control Hub</span>
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 600, color: '#FFFFFF' }}>
              School Administration & Academic Governance
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Monitoring 7 Classes (Grade 1-7), 8 Subjects, 1,400 Quiz capacity, and Homework evaluations.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className="btn-accent"
              onClick={() => onNavigate('adminQuizzes')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}
            >
              <Plus size={14} /> Create Quiz
            </button>
            <button
              className="btn-primary-glass"
              onClick={() => onNavigate('adminHomework')}
              style={{ padding: '10px 16px', fontSize: '12.5px' }}
            >
              Assign Homework
            </button>
          </div>
        </div>
      </div>

      {/* 6 Key Performance Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Registered Students</span>
            <Users size={16} color="var(--accent-lime)" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.studentsCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--accent-lime)', display: 'block', marginTop: '4px' }}>Across 7 grades</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Academic Classes</span>
            <GraduationCap size={16} color="var(--accent-cyan)" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.classesCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Class 1 to 7</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Core Subjects</span>
            <BookOpen size={16} color="var(--accent-orange)" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.subjectsCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Tri-lingual curriculum</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Active Quizzes</span>
            <CheckSquare size={16} color="#A855F7" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.quizzesCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>25 / Subject</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Homework Tasks</span>
            <Clock size={16} color="#EC4899" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.homeworkCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '4px' }}>Whole-class assigned</span>
        </div>

        <div className="glass-panel" style={{ padding: '20px', borderRadius: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Submissions</span>
            <TrendingUp size={16} color="#38BDF8" />
          </div>
          <span style={{ fontSize: '28px', fontWeight: 700, color: '#FFFFFF' }}>{stats.submissionsCount}</span>
          <span style={{ fontSize: '11px', color: 'var(--accent-cyan)', display: 'block', marginTop: '4px' }}>Ready for review</span>
        </div>
      </div>

      {/* Two Column Section */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '20px' }}>
        {/* Quick Management Shortcuts */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', marginBottom: '16px' }}>
            Administrative Operations
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
            <div
              className="glass-panel-nested"
              onClick={() => onNavigate('adminStudents')}
              style={{ padding: '16px', cursor: 'pointer', borderRadius: '18px' }}
            >
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', marginBottom: '4px' }}>
                Manage Students
              </h4>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Enroll rural learners, assign classes, and inspect progress.
              </p>
            </div>

            <div
              className="glass-panel-nested"
              onClick={() => onNavigate('adminQuizzes')}
              style={{ padding: '16px', cursor: 'pointer', borderRadius: '18px' }}
            >
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', marginBottom: '4px' }}>
                Quiz Management
              </h4>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Add questions, correct answers, explanations, and publish.
              </p>
            </div>

            <div
              className="glass-panel-nested"
              onClick={() => onNavigate('adminHomework')}
              style={{ padding: '16px', cursor: 'pointer', borderRadius: '18px' }}
            >
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', marginBottom: '4px' }}>
                Homework Evaluation
              </h4>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Assign class tasks, review submissions, and provide marks & feedback.
              </p>
            </div>

            <div
              className="glass-panel-nested"
              onClick={() => onNavigate('adminReports')}
              style={{ padding: '16px', cursor: 'pointer', borderRadius: '18px' }}
            >
              <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#FFFFFF', marginBottom: '4px' }}>
                Performance Reports
              </h4>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Class performance distribution, mastery rates, and milestones.
              </p>
            </div>
          </div>
        </div>

        {/* Classes Overview */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', gap: '8px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', margin: 0 }}>
              Classes Directory (Classes 1 - 7)
            </h3>
            <button
              type="button"
              onClick={() => loadDashboardData(selectedClassId)}
              title="Refresh class student counts"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#D1D5DB',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={12} /> Sync
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {CLASS_ITEMS.map((cls) => {
              const countInClass = students.filter(
                (s) => String(s.classId || '').trim().toLowerCase() === cls.id
              ).length;
              const isSelected = selectedClassId === cls.id;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => handleSelectClass(cls.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    background: isSelected ? 'rgba(163, 230, 53, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                    border: isSelected ? '1px solid rgba(163, 230, 53, 0.45)' : '1px solid transparent',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="badge-pill badge-lime" style={{ fontSize: '10px' }}>Grade {cls.num}</span>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: '#FFFFFF' }}>{cls.name}</span>
                  </div>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: isSelected ? '#A3E635' : 'var(--text-cyan)' }}>
                    {countInClass} {countInClass === 1 ? 'Student' : 'Students'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Class Student Roster */}
      <div className="glass-panel" style={{ padding: '24px', marginTop: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 600, color: '#FFFFFF', margin: 0 }}>
                {CLASS_ITEMS.find((c) => c.id === selectedClassId)?.name || 'Class'} — Registered Students
              </h3>
              <span className="badge-pill badge-cyan" style={{ fontSize: '11px' }}>
                {classStudents.length} {classStudents.length === 1 ? 'Student' : 'Students'}
              </span>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', marginBottom: 0 }}>
              Showing students strictly enrolled in {CLASS_ITEMS.find((c) => c.id === selectedClassId)?.name}. Auto-updates when new students register
              {lastSyncedAt ? ` • Last synced ${lastSyncedAt}` : ''}.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {CLASS_ITEMS.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => handleSelectClass(cls.id)}
                style={{
                  padding: '6px 11px',
                  borderRadius: '10px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: selectedClassId === cls.id ? '#A3E635' : 'rgba(255, 255, 255, 0.05)',
                  color: selectedClassId === cls.id ? '#0F172A' : '#E5E7EB',
                  border: selectedClassId === cls.id ? '1px solid #A3E635' : '1px solid rgba(255, 255, 255, 0.12)'
                }}
              >
                {cls.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '640px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.08)', color: 'var(--text-muted)', fontSize: '11.5px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <th style={{ padding: '11px 12px' }}>Roll Number</th>
                <th style={{ padding: '11px 12px' }}>Student Name</th>
                <th style={{ padding: '11px 12px' }}>USN</th>
                <th style={{ padding: '11px 12px' }}>Email</th>
                <th style={{ padding: '11px 12px' }}>Class</th>
              </tr>
            </thead>
            <tbody>
              {loadingRoster && classStudents.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    Loading students for {CLASS_ITEMS.find((c) => c.id === selectedClassId)?.name}...
                  </td>
                </tr>
              ) : classStudents.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{ padding: '28px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '13px' }}>
                    No students registered in {CLASS_ITEMS.find((c) => c.id === selectedClassId)?.name} yet.
                  </td>
                </tr>
              ) : (
                classStudents.map((stud) => (
                  <tr key={stud.id || stud.email} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)', fontSize: '13px' }}>
                    <td style={{ padding: '12px', fontWeight: 700, color: '#A3E635', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Hash size={12} /> {stud.rollNumber || '—'}
                      </span>
                    </td>
                    <td style={{ padding: '12px', fontWeight: 600, color: '#FFFFFF' }}>
                      {stud.name}
                    </td>
                    <td style={{ padding: '12px', color: '#A78BFA', fontWeight: 600, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {stud.usn || '—'}
                    </td>
                    <td style={{ padding: '12px', color: 'var(--text-secondary)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Mail size={12} color="#22D3EE" /> {stud.email}
                      </span>
                    </td>
                    <td style={{ padding: '12px' }}>
                      <span className="badge-pill badge-glass" style={{ fontSize: '11px' }}>
                        {stud.className || CLASS_ITEMS.find((c) => c.id === selectedClassId)?.name}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
