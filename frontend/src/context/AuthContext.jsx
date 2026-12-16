import React, { createContext, useContext, useState } from 'react';
import { api } from '../services/api';
import { storage } from '../services/storage';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => storage.getCurrentUser());
  const [adminPreviewBackup, setAdminPreviewBackup] = useState(() => {
    return JSON.parse(localStorage.getItem('dlp_admin_session_backup') || 'null');
  });
  const [loading, setLoading] = useState(false);

  const login = async (email, password, role) => {
    setLoading(true);
    try {
      localStorage.removeItem('dlp_admin_session_backup');
      setAdminPreviewBackup(null);
      const res = await api.login(email, password, role);
      if (res.success) {
        setCurrentUser(res.user);
        return { success: true };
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

  const logout = () => {
    api.logout();
    setAdminPreviewBackup(null);
    setCurrentUser(null);
  };

  const refreshCurrentUser = () => {
    setCurrentUser(storage.getCurrentUser());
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
