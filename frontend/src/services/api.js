import { storage, initStorage } from './storage';
import { CLASSES_LIST, SUBJECT_LIST } from './curriculumData';
import { generateFreeTutorResponse } from './tutorEngine';

// Initialize storage defaults
initStorage();

// Connect React Frontend to PHP REST API
// - In local dev: Vite proxies /api -> http://127.0.0.1:8000
// - In production (Vercel/Netlify): Set VITE_API_BASE_URL to your Render/Railway backend URL
const ENV_API_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const BACKEND_BASE_URL = ENV_API_URL
  ? (ENV_API_URL.endsWith('.php') ? ENV_API_URL : `${ENV_API_URL}/index.php`)
  : '/api/index.php';

const getLocalDateKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const buildEmptyProgress = (classId = 'c1') => {
  const todayKey = getLocalDateKey();
  const now = new Date();
  const dow = now.getDay(); // 0=Sun..6=Sat
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const fullDayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const days = dayNames.map((day, idx) => {
    const dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + idx);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return {
      day,
      fullDay: fullDayNames[idx],
      dateKey: key,
      completedCount: 0,
      percentage: 0,
      isToday: key === todayKey
    };
  });

  return {
    classId,
    overall: {
      completedUnitsCount: 0,
      totalUnits: 200,
      completedLessonsCount: 0,
      passedQuizzesCount: 0,
      quizAttemptsCount: 0,
      submittedHomeworkCount: 0,
      assignedHomeworkCount: 0,
      pendingHomeworkCount: 0,
      completedActivitiesTotal: 0,
      totalAvailableActivities: 200,
      percentage: 0
    },
    subjectProgress: SUBJECT_LIST.map((s) => ({
      subjectCode: s.code,
      subjectName: s.name,
      color: s.color,
      completedUnits: [],
      completedLessonIds: [],
      passedQuizIds: [],
      completedCount: 0,
      totalUnits: 25,
      progressPercentage: 0,
      attemptsCount: 0,
      averageScore: null
    })),
    daily: {
      todayDate: todayKey,
      completedToday: 0,
      dailyTarget: 3,
      dailyPercentage: 0,
      lessonsToday: 0,
      quizzesToday: 0,
      homeworkToday: 0,
      recentActivityDays: []
    },
    weekly: {
      weekStart: days[0]?.dateKey || todayKey,
      weekEnd: days[6]?.dateKey || todayKey,
      days,
      weeklyCompletedCount: 0,
      weeklyTarget: 21,
      weeklyPercentage: 0,
      activeDaysThisWeek: 0
    },
    streak: {
      currentStreak: 0,
      longestStreak: 0,
      totalActiveDays: 0,
      completedToday: false
    },
    areasToImprove: [],
    hasSufficientData: false,
    badges: [],
    attempts: []
  };
};

const getAuthHeaders = () => {
  const token = localStorage.getItem('dlp_session_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  // Auth - Verifies credentials through PHP REST API and MongoDB
  login: async (email, password, role = 'student') => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role }),
        signal: AbortSignal.timeout(45000)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const user = data.data.user || data.user;
        const token = data.data.token || data.token;
        if (token) {
          localStorage.setItem('dlp_session_token', token);
        }
        storage.setCurrentUser(user);
        return { success: true, user, token, restoredClass: data.data?.restoredClass };
      } else {
        return { success: false, message: data.message || 'Login failed. Please verify your credentials.' };
      }
    } catch (e) {
      console.error('Authentication connection error:', e);
      return { success: false, message: 'Unable to sign in right now. Please try again in a moment.' };
    }
  },

  // Verify existing server-side session token on page refresh / startup
  verifySession: async () => {
    const token = localStorage.getItem('dlp_session_token');
    if (!token) {
      storage.setCurrentUser(null);
      return { valid: false, user: null };
    }

    // Fast client-side expiration check before calling backend
    try {
      const parts = token.split('.');
      if (parts.length !== 2) {
        localStorage.removeItem('dlp_session_token');
        localStorage.removeItem('dlp_admin_session_backup');
        storage.setCurrentUser(null);
        return { valid: false, user: null };
      }
      const b64 = parts[0].replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      if (!payload?.exp || payload.exp * 1000 < Date.now()) {
        localStorage.removeItem('dlp_session_token');
        localStorage.removeItem('dlp_admin_session_backup');
        storage.setCurrentUser(null);
        return { valid: false, user: null };
      }
    } catch (e) {
      localStorage.removeItem('dlp_session_token');
      localStorage.removeItem('dlp_admin_session_backup');
      storage.setCurrentUser(null);
      return { valid: false, user: null };
    }

    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=me`, {
        method: 'GET',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(45000)
      });
      const data = await res.json();
      if (res.ok && data.success && data.data?.user) {
        storage.setCurrentUser(data.data.user);
        return { valid: true, user: data.data.user };
      }
    } catch (e) {
      console.warn('Session verification failed:', e);
    }

    localStorage.removeItem('dlp_session_token');
    localStorage.removeItem('dlp_admin_session_backup');
    storage.setCurrentUser(null);
    return { valid: false, user: null };
  },

  logout: async () => {
    const headers = getAuthHeaders();
    localStorage.removeItem('dlp_session_token');
    localStorage.removeItem('dlp_admin_session_backup');
    storage.setCurrentUser(null);
    try {
      await fetch(`${BACKEND_BASE_URL}?action=logout`, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(4000)
      });
    } catch (e) {
      // ignore network error after local session clear
    }
    return { success: true };
  },

  requestPasswordReset: async (email = '') => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=forgot_password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ email: (email || '').trim() }),
        signal: AbortSignal.timeout(8000)
      });
      const data = await res.json();
      return {
        success: Boolean(res.ok && data.success),
        status: res.status,
        message: data.message || (res.ok ? 'Reset link sent to your registered email.' : 'Unable to send reset link.')
      };
    } catch (e) {
      console.error('Password reset request error:', e);
      return { success: false, message: 'Could not reach the server to send the reset link. Please try again.' };
    }
  },

  resetPassword: async ({ token, newPassword, confirmPassword }) => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=reset_password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: (token || '').trim(),
          newPassword,
          confirmPassword
        }),
        signal: AbortSignal.timeout(8000)
      });
      const data = await res.json();
      return {
        success: Boolean(res.ok && data.success),
        status: res.status,
        message: data.message || (res.ok ? 'Password updated successfully.' : 'Failed to reset password.')
      };
    } catch (e) {
      console.error('Reset password error:', e);
      return { success: false, message: 'Could not connect to server to reset password.' };
    }
  },

  getCurrentUser: () => {
    return storage.getCurrentUser();
  },

  // Class selection for student (persists in MongoDB and localStorage)
  selectStudentClass: async (studentId, classId) => {
    try {
      const classMap = {
        'c1': { name: 'Class 1', std: '1st STD' },
        'c2': { name: 'Class 2', std: '2nd STD' },
        'c3': { name: 'Class 3', std: '3rd STD' },
        'c4': { name: 'Class 4', std: '4th STD' },
        'c5': { name: 'Class 5', std: '5th STD' },
        'c6': { name: 'Class 6', std: '6th STD' },
        'c7': { name: 'Class 7', std: '7th STD' },
      };
      const classInfo = classMap[classId] || { name: `Class ${classId.replace('c', '')}`, std: `${classId.replace('c', '')}th STD` };

      await fetch(`${BACKEND_BASE_URL}?action=students&sub=update_class&id=${encodeURIComponent(studentId)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          classId,
          className: classInfo.name,
          classStd: classInfo.std
        }),
        signal: AbortSignal.timeout(4000)
      });
    } catch (e) {
      console.warn('Backend updateClass fallback to storage:', e);
    }

    const updated = storage.updateStudentClass(studentId, classId);
    return { success: true, user: updated };
  },

  updateStudent: async (studentId, updates) => {
    if (updates?.classId) {
      await api.selectStudentClass(studentId, updates.classId);
    }
    const students = storage.getStudents();
    const idx = students.findIndex(s => s.id === studentId || s.studentId === studentId);
    if (idx !== -1) {
      students[idx] = { ...students[idx], ...updates };
      storage.saveStudents(students);
      return { success: true, student: students[idx] };
    }
    return { success: true };
  },

  getClasses: async () => {
    return storage.getClasses();
  },

  getSubjects: async () => {
    return storage.getSubjects();
  },

  // Units & Curriculum (25 units per subject, 7 classes x 8 subjects = 1400 units)
  getUnits: async (classId, subjectCode) => {
    return storage.getAllUnitsByClassAndSubject(classId, subjectCode);
  },

  getUnitById: async (unitId) => {
    return storage.getUnitById(unitId);
  },

  saveUnit: async (unitData) => {
    storage.saveUnit(unitData);
    return { success: true };
  },

  getUnitAttempts: async (studentId, unitId) => {
    const prog = await api.getDashboardProgress(null, studentId);
    const list = Array.isArray(prog?.attempts) ? prog.attempts : storage.getUnitAttempts(studentId, unitId);
    return unitId ? list.filter((a) => a.unitId === unitId) : list;
  },

  // Quizzes Management
  getQuizzes: async (classId, subjectCode) => {
    const units = storage.getAllUnitsByClassAndSubject(classId, subjectCode);
    return units.map(u => ({
      id: u.unitId,
      unitId: u.unitId,
      title: `${u.title} - Quiz`,
      classId: u.classId,
      subjectCode: u.subjectCode,
      questions: u.questions || [],
      durationMinutes: u.durationMinutes || 10,
      passingScore: 70,
      description: u.description
    }));
  },

  getAllQuizzes: async () => {
    const all = [];
    for (const cls of CLASSES_LIST) {
      for (const subj of SUBJECT_LIST) {
        const units = storage.getAllUnitsByClassAndSubject(cls.id, subj.code);
        for (const u of units) {
          all.push({
            id: u.unitId,
            unitId: u.unitId,
            title: `${u.title} - Quiz`,
            classId: u.classId,
            subjectCode: u.subjectCode,
            questions: u.questions || [],
            passingScore: 70,
          });
        }
      }
    }
    return all;
  },

  getQuizById: async (quizId) => {
    const unit = storage.getUnitById(quizId);
    if (!unit) return null;
    return {
      id: unit.unitId,
      unitId: unit.unitId,
      title: `${unit.title} - Quiz`,
      classId: unit.classId,
      subjectCode: unit.subjectCode,
      questions: unit.questions || [],
      durationMinutes: unit.durationMinutes || 10,
      passingScore: 70,
      description: unit.description
    };
  },

  submitQuiz: async (quizId, studentId, answers) => {
    return api.submitUnitQuiz(quizId, studentId, answers);
  },

  // Complete a unit lesson cleanly (idempotent per student + unitId)
  completeLesson: async ({ unitId, classId, subjectCode, subjectName, unitNumber, unitTitle }) => {
    const todayKey = getLocalDateKey();
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=progress&sub=complete_lesson`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          unitId,
          classId,
          subjectCode,
          subjectName,
          unitNumber,
          unitTitle,
          dateKey: todayKey
        }),
        signal: AbortSignal.timeout(8000)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        storage.markLessonCompleted({ unitId, classId, subjectCode, unitNumber });
        return {
          success: true,
          alreadyCompleted: Boolean(data.data?.alreadyCompleted),
          progress: data.data?.progress || null,
          message: data.message
        };
      }
      return { success: false, message: data.message || 'Unable to save lesson completion.' };
    } catch (e) {
      console.warn('Offline lesson completion saved locally:', e);
      const localRes = storage.markLessonCompleted({ unitId, classId, subjectCode, unitNumber });
      return { success: true, alreadyCompleted: localRes.alreadyCompleted };
    }
  },

  // Unit Quiz Submission (persisted in MongoDB + local mirror)
  submitUnitQuiz: async (unitId, studentId, answers) => {
    const unit = storage.getUnitById(unitId);
    if (!unit) throw new Error('Unit not found');

    const questions = unit.questions || [];
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correctAnswer) {
        correctCount++;
      }
    });

    const total = questions.length || 1;
    const percentage = Math.round((correctCount / total) * 100);
    const passed = percentage >= 70;
    const todayKey = getLocalDateKey();

    let attempt = {
      attemptId: `att_${Date.now()}`,
      unitId: unit.unitId,
      studentId,
      classId: unit.classId,
      subjectCode: unit.subjectCode,
      subjectName: unit.subjectName || unit.subjectCode,
      unitNumber: unit.unitNumber,
      unitTitle: unit.unitTitle || unit.title,
      score: correctCount,
      total: questions.length,
      totalQuestions: questions.length,
      correctCount,
      percentage,
      passed,
      attemptedAt: todayKey,
      completedAt: new Date().toISOString()
    };

    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=progress&sub=record_quiz`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          unitId: unit.unitId,
          classId: unit.classId,
          subjectCode: unit.subjectCode,
          subjectName: unit.subjectName || unit.subjectCode,
          unitNumber: unit.unitNumber,
          unitTitle: unit.unitTitle || unit.title,
          score: correctCount,
          total: questions.length,
          dateKey: todayKey
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data?.attempt) {
          attempt = {
            ...attempt,
            ...data.data.attempt,
            newBadges: data.data.newBadges || []
          };
        }
      }
    } catch (e) {
      console.warn('Quiz sync fallback to local storage:', e);
    }

    storage.saveUnitAttempt(attempt);
    return attempt;
  },

  // Homework
  getHomework: async (classId = null) => {
    try {
      const url = classId
        ? `${BACKEND_BASE_URL}?action=homework&classId=${encodeURIComponent(classId)}`
        : `${BACKEND_BASE_URL}?action=homework`;
      const res = await fetch(url, { headers: getAuthHeaders(), signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          return data.data;
        }
      }
    } catch (e) {
      // Fallback to storage
    }
    return storage.getHomework(classId);
  },

  getHomeworkList: async (classId = null) => {
    return api.getHomework(classId);
  },

  getSubmissions: async (homeworkId = null, studentId = null) => {
    try {
      const params = new URLSearchParams({ action: 'homework', sub: 'submissions' });
      if (homeworkId) params.set('homeworkId', homeworkId);
      if (studentId) params.set('studentId', studentId);
      const res = await fetch(`${BACKEND_BASE_URL}?${params.toString()}`, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          return data.data;
        }
      }
    } catch (e) {
      // Fallback to storage
    }
    return storage.getSubmissions(homeworkId, studentId);
  },

  getHomeworkSubmissions: async (homeworkId = null, studentId = null) => {
    return api.getSubmissions(homeworkId, studentId);
  },

  submitHomework: async (submissionData) => {
    const subs = storage.getSubmissions();
    const todayKey = getLocalDateKey();
    const newSub = {
      id: `sub_${Date.now()}`,
      ...submissionData,
      dateKey: todayKey,
      status: 'Submitted',
      submittedAt: todayKey
    };
    const existingIdx = subs.findIndex(
      (s) => s.homeworkId === submissionData.homeworkId && s.studentId === submissionData.studentId
    );
    if (existingIdx !== -1) {
      subs[existingIdx] = { ...subs[existingIdx], ...newSub };
    } else {
      subs.push(newSub);
    }
    storage.saveSubmissions(subs);

    try {
      await fetch(`${BACKEND_BASE_URL}?action=homework&sub=submit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newSub),
        signal: AbortSignal.timeout(6000)
      });
    } catch (e) {
      // Saved locally
    }

    return { success: true, submission: newSub };
  },

  gradeSubmission: async (submissionId, marks, feedback) => {
    try {
      await fetch(`${BACKEND_BASE_URL}?action=homework&sub=grade&id=${encodeURIComponent(submissionId)}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ marks, feedback }),
        signal: AbortSignal.timeout(3000)
      });
    } catch (e) {
      // Fallback local
    }

    const subs = storage.getSubmissions();
    const idx = subs.findIndex(s => s.id === submissionId);
    if (idx !== -1) {
      subs[idx] = {
        ...subs[idx],
        marks,
        feedback,
        status: 'Reviewed',
        gradedAt: new Date().toISOString().split('T')[0]
      };
      storage.saveSubmissions(subs);
      return { success: true, submission: subs[idx] };
    }
    return { success: false, message: 'Submission not found' };
  },

  gradeHomework: async (submissionId, gradeData) => {
    return api.gradeSubmission(submissionId, gradeData.marks, gradeData.feedback);
  },

  createHomework: async (hwData) => {
    const hwList = storage.getHomework();
    const newHw = {
      id: `hw_${Date.now()}`,
      ...hwData,
      assignedDate: new Date().toISOString().split('T')[0],
      status: 'Assigned',
      createdAt: new Date().toISOString()
    };
    hwList.unshift(newHw);
    storage.saveHomework(hwList);

    try {
      await fetch(`${BACKEND_BASE_URL}?action=homework`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(newHw),
        signal: AbortSignal.timeout(3000)
      });
    } catch (e) {
      // Saved locally
    }

    return { success: true, homework: newHw };
  },

  // Dashboard helpers
  getSchedule: async (classId = null) => {
    return storage.getSchedule(classId);
  },

  getBreakdown: async () => {
    return storage.getBreakdown();
  },

  // AI Tutor Integration (called by AITutorPage and ChatbotDrawer)
  askAITutor: async ({ message, history = [], studentContext = {} }) => {
    return api.sendTutorMessage(message, studentContext, history);
  },

  sendTutorMessage: async (message, studentContext = {}, conversationHistory = []) => {
    // 1. Try secure PHP backend endpoint first (Groq / Gemini / OpenRouter / xAI)
    try {
      const backendRes = await fetch(`${BACKEND_BASE_URL}?action=tutor`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          message,
          history: conversationHistory.slice(-8),
          studentContext
        }),
        signal: AbortSignal.timeout(25000)
      });
      if (backendRes.ok) {
        const data = await backendRes.json();
        const modelLabel = data?.data?.model || '';
        const isGenericOffline = modelLabel.toLowerCase().includes('offline-ready');
        if (data.success && data.data?.reply && !isGenericOffline) {
          return {
            success: true,
            reply: data.data.reply,
            model: modelLabel || 'AI Tutor'
          };
        }
      }
    } catch (err) {
      console.warn('Backend AI Tutor unavailable, using built-in curriculum solver:', err);
    }

    // 2. Fallback to enhanced curriculum + step-by-step math/language solver
    return api.generateLocalTutorResponse(message, studentContext);
  },

  generateLocalTutorResponse: (message, context = {}) => {
    return generateFreeTutorResponse(message, context);
  },

  // Database-Backed Student Progress, Daily/Weekly Activity, Streaks & Areas to Improve
  getDashboardProgress: async (classId = null, studentId = null) => {
    const currentUser = storage.getCurrentUser();
    const resolvedClassId = classId || currentUser?.classId || 'c1';
    const todayKey = getLocalDateKey();

    try {
      const params = new URLSearchParams({ action: 'progress', today: todayKey });
      if (resolvedClassId) params.set('classId', resolvedClassId);
      if (studentId && currentUser?.role === 'admin') {
        params.set('studentId', studentId);
      }
      const res = await fetch(`${BACKEND_BASE_URL}?${params.toString()}`, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          return data.data;
        }
      }
    } catch (e) {
      console.warn('Progress API fallback:', e);
    }

    return buildEmptyProgress(resolvedClassId);
  },

  getAdminReportsOverview: async () => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=progress&sub=admin_overview`, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          return data.data;
        }
      }
    } catch (e) {
      console.warn('Admin overview API error:', e);
    }
    return null;
  },

  // Progress & Badges
  getStudentSubjectProgress: async (studentId, classId, subjectCode) => {
    const dash = await api.getDashboardProgress(classId, studentId);
    const subj = (dash?.subjectProgress || []).find((s) => s.subjectCode === subjectCode);
    if (subj) {
      return subj;
    }
    return storage.getStudentSubjectProgress(studentId, classId, subjectCode);
  },

  getStudentOverallProgress: async (studentId, classId) => {
    const dash = await api.getDashboardProgress(classId, studentId);
    if (dash?.overall) {
      return {
        totalCompleted: dash.overall.completedUnitsCount || 0,
        totalUnits: dash.overall.totalUnits || 200,
        percentage: dash.overall.percentage || 0
      };
    }
    return storage.getStudentOverallProgress(studentId, classId);
  },

  getStudentBadges: async (studentId, classId, subjectCode) => {
    const dash = await api.getDashboardProgress(classId, studentId);
    let list = Array.isArray(dash?.badges) ? dash.badges : storage.getStudentBadges(studentId, classId, subjectCode);
    if (classId) list = list.filter((b) => !b.classId || b.classId === classId);
    if (subjectCode) list = list.filter((b) => b.subjectCode === subjectCode);
    return list;
  },

  // Students Management & Registration (Connected to PHP REST API + MongoDB)
  getStudents: async (classId = null) => {
    const normalizedFilter = classId && classId !== 'all' ? String(classId).trim().toLowerCase() : null;
    try {
      const url = normalizedFilter
        ? `${BACKEND_BASE_URL}?action=students&classId=${encodeURIComponent(normalizedFilter)}`
        : `${BACKEND_BASE_URL}?action=students`;
      const res = await fetch(url, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          return normalizedFilter
            ? data.data.filter((s) => String(s.classId || '').trim().toLowerCase() === normalizedFilter)
            : data.data;
        }
      }
    } catch (e) {
      console.warn('Backend getStudents fallback:', e);
    }
    const fallbackList = storage.getStudents();
    return normalizedFilter
      ? fallbackList.filter((s) => String(s.classId || '').trim().toLowerCase() === normalizedFilter)
      : fallbackList;
  },

  getRegistrationStats: async () => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=students&sub=stats`, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(4000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          return data.data;
        }
      }
    } catch (e) {
      console.warn('Backend getRegistrationStats fallback:', e);
    }
    return storage.getRegistrationStats();
  },

  getStudentFullProfile: async (studentId) => {
    const allStudents = await api.getStudents();
    const student = allStudents.find(s => s.id === studentId || s.studentId === studentId) || null;
    const classId = student?.classId || 'c1';

    const prog = await api.getDashboardProgress(classId, studentId);
    const subjectProgress = (prog?.subjectProgress || SUBJECT_LIST.map((s) => ({
      subjectCode: s.code,
      subjectName: s.name,
      completedCount: 0,
      progressPercentage: 0
    }))).map((sp) => ({
      subjectCode: sp.subjectCode,
      subjectName: sp.subjectName,
      completedCount: sp.completedCount || 0,
      percentage: sp.progressPercentage || 0
    }));

    return {
      student,
      overallProgress: {
        totalCompleted: prog?.overall?.completedUnitsCount || 0,
        totalUnits: prog?.overall?.totalUnits || 200,
        percentage: prog?.overall?.percentage || 0,
        subjectProgress,
      },
      badges: prog?.badges || [],
      attempts: prog?.attempts || [],
    };
  },

  // Register Student via PHP REST API + MongoDB
  registerStudent: async (studentData) => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=students&sub=register`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: studentData.name,
          email: studentData.email,
          password: studentData.password,
          confirmPassword: studentData.confirmPassword || studentData.confirm_password,
          classId: studentData.classId,
          className: studentData.className,
          classStd: studentData.classStd
        }),
        signal: AbortSignal.timeout(6000)
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const newStudent = data.data || data.student;
        try { storage.registerStudent(newStudent); } catch (e) { /* already synced */ }
        return { success: true, student: newStudent, message: data.message };
      } else {
        return {
          success: false,
          status: res.status,
          message: data.message || (res.status === 409 ? 'A student account with this email address already exists.' : 'Registration failed.')
        };
      }
    } catch (e) {
      console.error('Registration connection error:', e);
      return { success: false, message: 'Unable to complete registration right now. Please try again in a moment.' };
    }
  },

  toggleStudentStatus: async (studentId) => {
    try {
      const res = await fetch(`${BACKEND_BASE_URL}?action=students&sub=toggle_status&id=${encodeURIComponent(studentId)}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(4000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          storage.toggleStudentStatus(studentId);
          return { success: true, status: data.data?.status };
        }
      }
    } catch (e) {
      console.warn('Backend toggleStudentStatus fallback:', e);
    }
    const updated = storage.toggleStudentStatus(studentId);
    return { success: true, status: updated?.status };
  }
};
