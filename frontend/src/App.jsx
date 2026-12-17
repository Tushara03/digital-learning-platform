import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar } from './components/navigation/Navbar';
import { SelectClassPage } from './pages/SelectClassPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { SubjectsPage } from './pages/SubjectsPage';
import { SubjectUnitsPage } from './pages/SubjectUnitsPage';
import { UnitDetailPage } from './pages/UnitDetailPage';
import { MyClassesPage } from './pages/MyClassesPage';
import { HomeworkPage } from './pages/HomeworkPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminStudentsPage } from './pages/AdminStudentsPage';
import { AdminQuizManagementPage } from './pages/AdminQuizManagementPage';
import { AdminHomeworkPage } from './pages/AdminHomeworkPage';
import { AdminReportsPage } from './pages/AdminReportsPage';
import { LoginPage } from './pages/LoginPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { AITutorPage } from './pages/AITutorPage';
import { ChatbotDrawer } from './components/chatbot/ChatbotDrawer';
import { PhoneCall, Mail } from 'lucide-react';
import './styles/index.css';

const STUDENT_ROUTE_PATHS = {
  dashboard: '/dashboard',
  selectClass: '/select-class',
  subjects: '/subjects',
  subjectUnits: '/units',
  unitDetail: '/unit',
  tutor: '/tutor',
  myClasses: '/classes',
  homework: '/homework',
  achievements: '/achievements',
  support: '/support',
};

const ADMIN_ROUTE_PATHS = {
  adminDashboard: '/admin',
  adminStudents: '/admin/students',
  adminClasses: '/admin/classes',
  adminSubjects: '/admin/subjects',
  adminQuizzes: '/admin/quizzes',
  adminHomework: '/admin/homework',
  adminReports: '/admin/reports',
};

const PATH_TO_TAB = {
  '/dashboard': 'dashboard',
  '/select-class': 'selectClass',
  '/subjects': 'subjects',
  '/units': 'subjectUnits',
  '/unit': 'unitDetail',
  '/tutor': 'tutor',
  '/classes': 'myClasses',
  '/homework': 'homework',
  '/achievements': 'achievements',
  '/support': 'support',
  '/admin': 'adminDashboard',
  '/admin/dashboard': 'adminDashboard',
  '/admin/students': 'adminStudents',
  '/admin/classes': 'adminClasses',
  '/admin/subjects': 'adminSubjects',
  '/admin/quizzes': 'adminQuizzes',
  '/admin/homework': 'adminHomework',
  '/admin/reports': 'adminReports',
};

const normalizePath = (pathname) => {
  const clean = (pathname || '/').replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
};

const getTabForLocation = (pathname, user) => {
  if (!user) return null;
  const cleanPath = normalizePath(pathname);
  const mappedTab = PATH_TO_TAB[cleanPath];
  const isAdmin = user.role === 'admin';

  if (isAdmin) {
    if (mappedTab && ADMIN_ROUTE_PATHS[mappedTab]) {
      return mappedTab;
    }
    return 'adminDashboard';
  }

  if (mappedTab && STUDENT_ROUTE_PATHS[mappedTab]) {
    return mappedTab;
  }
  return 'dashboard';
};

const getPathForTab = (tab, isAdmin, subjectCode, unitId) => {
  if (isAdmin) {
    return ADMIN_ROUTE_PATHS[tab] || '/admin';
  }
  const basePath = STUDENT_ROUTE_PATHS[tab] || '/dashboard';
  if (tab === 'subjectUnits' && subjectCode) {
    return `${basePath}?subject=${encodeURIComponent(subjectCode)}`;
  }
  if (tab === 'unitDetail' && unitId) {
    return `${basePath}?id=${encodeURIComponent(unitId)}`;
  }
  return basePath;
};

const MainApp = () => {
  const { currentUser, checkingAuth } = useAuth();
  const isAdmin = currentUser?.role === 'admin';

  const [selectedSubjectCode, setSelectedSubjectCode] = useState(() => {
    return new URLSearchParams(window.location.search).get('subject') || 'mathematics';
  });
  const [activeUnitId, setActiveUnitId] = useState(() => {
    return new URLSearchParams(window.location.search).get('id') || null;
  });

  const [activeTab, setActiveTab] = useState(() => {
    const tab = getTabForLocation(window.location.pathname, currentUser) || 'dashboard';
    if (tab === 'unitDetail' && !new URLSearchParams(window.location.search).get('id')) {
      return 'subjects';
    }
    return tab;
  });

  // Role-safe navigation helper that keeps browser URL synchronized
  const navigateToTab = useCallback((nextTab, { replace = false, subjectCode, unitId } = {}) => {
    if (!currentUser) {
      if (normalizePath(window.location.pathname) !== '/' || window.location.search !== '') {
        window.history.replaceState(null, '', '/');
      }
      return;
    }

    let safeTab = nextTab;
    if (isAdmin && !ADMIN_ROUTE_PATHS[safeTab]) {
      safeTab = 'adminDashboard';
    } else if (!isAdmin && !STUDENT_ROUTE_PATHS[safeTab]) {
      safeTab = 'dashboard';
    }

    const nextSubject = subjectCode ?? selectedSubjectCode;
    const nextUnit = unitId !== undefined ? unitId : activeUnitId;

    if (safeTab === 'unitDetail' && !nextUnit) {
      safeTab = 'subjects';
    }

    setActiveTab(safeTab);
    const targetUrl = getPathForTab(safeTab, isAdmin, nextSubject, nextUnit);
    const currentFull = `${normalizePath(window.location.pathname)}${window.location.search}`;
    if (currentFull !== targetUrl) {
      if (replace) {
        window.history.replaceState(null, '', targetUrl);
      } else {
        window.history.pushState(null, '', targetUrl);
      }
    }
  }, [currentUser, isAdmin, selectedSubjectCode, activeUnitId]);

  // Keep route guarded on auth changes, unauthenticated direct URL access, and redirects
  useEffect(() => {
    if (checkingAuth) return;

    if (normalizePath(window.location.pathname) === '/reset-password') {
      return;
    }

    if (!currentUser) {
      if (normalizePath(window.location.pathname) !== '/' || window.location.search !== '') {
        window.history.replaceState(null, '', '/');
      }
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const urlSubject = params.get('subject');
    const urlUnit = params.get('id');
    if (urlSubject && urlSubject !== selectedSubjectCode) {
      setSelectedSubjectCode(urlSubject);
    }
    if (urlUnit && urlUnit !== activeUnitId) {
      setActiveUnitId(urlUnit);
    }

    let resolvedTab = getTabForLocation(window.location.pathname, currentUser);
    if (resolvedTab === 'unitDetail' && !(urlUnit || activeUnitId)) {
      resolvedTab = 'subjects';
    }

    if (resolvedTab && resolvedTab !== activeTab) {
      setActiveTab(resolvedTab);
    }

    const expectedUrl = getPathForTab(
      resolvedTab || activeTab,
      isAdmin,
      urlSubject || selectedSubjectCode,
      urlUnit || activeUnitId
    );
    const currentFull = `${normalizePath(window.location.pathname)}${window.location.search}`;
    if (currentFull !== expectedUrl) {
      window.history.replaceState(null, '', expectedUrl);
    }
  }, [checkingAuth, currentUser, isAdmin]);

  const [, setRouteSyncTick] = useState(0);

  // Handle browser Back / Forward navigation safely (prevents viewing protected pages after logout)
  useEffect(() => {
    const handlePopState = () => {
      setRouteSyncTick((n) => n + 1);
      if (checkingAuth) return;
      if (normalizePath(window.location.pathname) === '/reset-password') {
        return;
      }
      if (!currentUser) {
        if (normalizePath(window.location.pathname) !== '/' || window.location.search !== '') {
          window.history.replaceState(null, '', '/');
        }
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const urlSubject = params.get('subject');
      const urlUnit = params.get('id');
      if (urlSubject) setSelectedSubjectCode(urlSubject);
      if (urlUnit) setActiveUnitId(urlUnit);

      let resolvedTab = getTabForLocation(window.location.pathname, currentUser);
      if (resolvedTab === 'unitDetail' && !(urlUnit || activeUnitId)) {
        resolvedTab = 'subjects';
      }

      if (resolvedTab) {
        setActiveTab(resolvedTab);
        const expectedUrl = getPathForTab(
          resolvedTab,
          currentUser.role === 'admin',
          urlSubject || selectedSubjectCode,
          urlUnit || activeUnitId
        );
        const currentFull = `${normalizePath(window.location.pathname)}${window.location.search}`;
        if (currentFull !== expectedUrl) {
          window.history.replaceState(null, '', expectedUrl);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [checkingAuth, currentUser, selectedSubjectCode, activeUnitId]);

  // Password reset route (accessible via secure email token link)
  if (normalizePath(window.location.pathname) === '/reset-password') {
    const resetToken = new URLSearchParams(window.location.search).get('token') || '';
    return (
      <ResetPasswordPage
        token={resetToken}
        onBackToLogin={() => {
          window.history.replaceState(null, '', '/');
          setRouteSyncTick((n) => n + 1);
        }}
      />
    );
  }

  // Loading state while verifying session token on refresh
  if (checkingAuth) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="glass-panel" style={{ padding: '32px 42px', borderRadius: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px' }}>
          Verifying session...
        </div>
      </div>
    );
  }

  // Unauthenticated users always land on the existing Login page
  if (!currentUser) {
    return <LoginPage />;
  }

  const renderContent = () => {
    if (isAdmin) {
      switch (activeTab) {
        case 'adminDashboard':
          return <AdminDashboard onNavigate={(tab) => navigateToTab(tab)} />;
        case 'adminStudents':
          return <AdminStudentsPage />;
        case 'adminClasses':
          return <MyClassesPage />;
        case 'adminSubjects':
        case 'adminQuizzes':
          return <AdminQuizManagementPage />;
        case 'adminHomework':
          return <AdminHomeworkPage />;
        case 'adminReports':
          return <AdminReportsPage />;
        default:
          return <AdminDashboard onNavigate={(tab) => navigateToTab(tab)} />;
      }
    }

    switch (activeTab) {
      case 'selectClass':
        return (
          <SelectClassPage
            onClassSelected={() => {
              navigateToTab('subjects');
            }}
          />
        );

      case 'dashboard':
        return (
          <StudentDashboard
            onNavigate={(tab, opts = {}) => {
              if (opts?.subjectCode) {
                setSelectedSubjectCode(opts.subjectCode);
              }
              navigateToTab(tab, opts);
            }}
          />
        );

      case 'subjects':
        return (
          <SubjectsPage
            onSelectSubject={(subjCode) => {
              setSelectedSubjectCode(subjCode);
              navigateToTab('subjectUnits', { subjectCode: subjCode });
            }}
            onChangeClass={() => navigateToTab('selectClass')}
          />
        );

      case 'subjectUnits':
        return (
          <SubjectUnitsPage
            subjectCode={selectedSubjectCode}
            onBack={() => navigateToTab('subjects')}
            onOpenUnit={(unitId) => {
              setActiveUnitId(unitId);
              navigateToTab('unitDetail', { unitId });
            }}
          />
        );

      case 'unitDetail':
        return (
          <UnitDetailPage
            unitId={activeUnitId}
            onBack={() => navigateToTab('subjectUnits')}
            onOpenTutor={(unitInfo) => {
              if (unitInfo?.subjectCode) setSelectedSubjectCode(unitInfo.subjectCode);
              navigateToTab('tutor');
            }}
          />
        );

      case 'tutor':
        return <AITutorPage initialSubjectCode={selectedSubjectCode} />;

      case 'myClasses':
        return <MyClassesPage onSwitchClass={() => navigateToTab('selectClass')} />;

      case 'homework':
        return <HomeworkPage />;

      case 'achievements':
        return <AchievementsPage />;

      case 'support':
        return (
          <div className="glass-panel" style={{ padding: '32px', maxWidth: '720px', margin: '0 auto' }}>
            <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#FFFFFF', marginBottom: '8px' }}>
              Rural Student & Teacher Support Desk
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', marginBottom: '24px' }}>
              Have questions regarding class selection, 25 unit lessons, quiz scoring, or badges? We are here to support your learning journey.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="glass-panel-nested" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <PhoneCall size={20} color="var(--accent-lime)" />
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Toll-Free Helpline</span>
                  <p style={{ fontSize: '14px', color: '#FFFFFF', fontWeight: 500 }}>1800-425-RURAL (Mon-Sat 9 AM - 6 PM)</p>
                </div>
              </div>
              <div className="glass-panel-nested" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Mail size={20} color="var(--accent-cyan)" />
                <div>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Email Assistance</span>
                  <p style={{ fontSize: '14px', color: '#FFFFFF', fontWeight: 500 }}>support@rurallearn.in</p>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return (
          <StudentDashboard
            onNavigate={(tab, opts = {}) => {
              if (opts?.subjectCode) {
                setSelectedSubjectCode(opts.subjectCode);
              }
              navigateToTab(tab, opts);
            }}
          />
        );
    }
  };

  return (
    <div className="ambient-lighting-wrapper">
      <div className="app-container">
        <Navbar
          activeTab={activeTab}
          setActiveTab={navigateToTab}
          onOpenClassSelect={() => navigateToTab('selectClass')}
        />
        <main>{renderContent()}</main>
      </div>
      <ChatbotDrawer />
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </LanguageProvider>
  );
}
