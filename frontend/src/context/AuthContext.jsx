import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { storage } from '../services/storage';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(() => {
    return Boolean(localStorage.getItem('dlp_session_token'));
  });
  const [adminPreviewBackup, setAdminPreviewBackup] = useState(() => {
    return JSON.parse(localStorage.getItem('dlp_admin_session_backup') || 'null');
  });
  const [loading, setLoading] = useState(false);

  // Verify stored token with backend on initial load / page refresh
  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      const token = localStorage.getItem('dlp_session_token');
      if (!token) {
        storage.setCurrentUser(null);
        if (active) {
          setCurrentUser(null);
          setCheckingAuth(false);
        }
        return;
      }

      const res = await api.verifySession();
      if (!active) return;

      if (res.valid && res.user) {
        setCurrentUser(res.user);
      } else {
        setAdminPreviewBackup(null);
        setCurrentUser(null);
      }
      setCheckingAuth(false);
    };

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password, role) => {
    setLoading(true);
    try {
      localStorage.removeItem('dlp_admin_session_backup');
      setAdminPreviewBackup(null);
      const res = await api.login(email, password, role);
      if (res.success) {
        setCurrentUser(res.user);
        return { success: true, user: res.user };
      }
      return { success: false, message: res.message };
    } finally {
      setLoading(false);
    }
  };

  const register = async (studentData) => {
    setLoading(true);
    try {
      const res = await api.registerStudent(studentData);
      if (res.success) {
        return { success: true, student: res.student };
      }
      return { success: false, message: res.message };
    } catch (err) {
      return { success: false, message: err.message || 'Registration failed' };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setAdminPreviewBackup(null);
    setCurrentUser(null);
    if (window.location.pathname !== '/' || window.location.search !== '') {
      window.history.replaceState(null, '', '/');
    }
    await api.logout();
  };

  const refreshCurrentUser = () => {
    const token = localStorage.getItem('dlp_session_token');
    if (token) {
      setCurrentUser(storage.getCurrentUser());
    }
  };

  // Only allow an authenticated Administrator to preview Student view & return to Admin
  const switchRole = (newRole) => {
    if (newRole === 'student' && currentUser?.role === 'admin') {
      localStorage.setItem('dlp_admin_session_backup', JSON.stringify(currentUser));
      setAdminPreviewBackup(currentUser);
      const students = storage.getStudents();
      const previewStudent = students[0] || {
        id: 's1',
        name: 'Preview Student',
        email: 'hammad@rurallearn.in',
        role: 'student',
        classId: 'c5',
        className: 'Class 5',
        classStd: '5th STD'
      };
      storage.setCurrentUser(previewStudent);
      setCurrentUser(previewStudent);
    } else if (newRole === 'admin' && adminPreviewBackup?.role === 'admin') {
      localStorage.removeItem('dlp_admin_session_backup');
      storage.setCurrentUser(adminPreviewBackup);
      setCurrentUser(adminPreviewBackup);
      setAdminPreviewBackup(null);
    }
  };

  const canSwitchRole = currentUser?.role === 'admin' || adminPreviewBackup?.role === 'admin';

  return (
    <AuthContext.Provider value={{
      currentUser,
      checkingAuth,
      login,
      register,
      logout,
      refreshCurrentUser,
      switchRole,
      canSwitchRole,
      loading
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
