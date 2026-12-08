'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export interface User {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  role?: string;
  bio?: string;
  background?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  sendEmailOtp: (email: string, name: string, purpose: 'signup' | 'change_password') => Promise<{ success: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (token: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  signup: (data: { name: string; email: string; phone: string; password: string; otp: string }) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (updatedData: Partial<User>) => Promise<{ success: boolean; error?: string }>;
  changePassword: (oldPass: string, newPass: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const authRequestGeneration = useRef(0);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    const requestGeneration = authRequestGeneration.current;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then(async (res) => res.ok ? res.json() : null)
      .then((data) => {
        if (mounted && requestGeneration === authRequestGeneration.current) {
          setUser(data?.success ? data.user : null);
        }
      })
      .catch(() => {
        if (mounted && requestGeneration === authRequestGeneration.current) setUser(null);
      })
      .finally(() => {
        if (mounted) setIsAuthLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!user) return;

    let inactivityTimer: ReturnType<typeof setTimeout>;
    let lastRefreshAt = Date.now();
    const endSession = () => {
      authRequestGeneration.current += 1;
      setUser(null);
      void fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login?reason=expired');
    };
    const refreshSession = () => {
      clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(endSession, 15 * 60 * 1000);
      if (Date.now() - lastRefreshAt < 5 * 60 * 1000) return;
      lastRefreshAt = Date.now();
      void fetch('/api/auth/session', { method: 'POST', cache: 'no-store' }).then((response) => {
        if (response.status === 401) endSession();
      }).catch(() => {});
    };

    const activityEvents: (keyof DocumentEventMap)[] = ['pointerdown', 'keydown', 'touchstart'];
    activityEvents.forEach((event) => document.addEventListener(event, refreshSession, { passive: true }));
    refreshSession();
    return () => {
      clearTimeout(inactivityTimer);
      activityEvents.forEach((event) => document.removeEventListener(event, refreshSession));
    };
  }, [user, router]);

  const sendEmailOtp = async (email: string, name: string, purpose: 'signup' | 'change_password') => {
    try {
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim(), name, purpose }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Failed to dispatch email verification code.' };
      }

      return { success: true };
    } catch {
      return { success: false, error: 'Network error connecting to email server.' };
    }
  };

  const requestPasswordReset = async (email: string) => {
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        return { success: false, error: data.error || 'Could not send a password reset link.' };
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Cannot connect to the authentication server.' };
    }
  };

  const resetPassword = async (token: string, newPassword: string) => {
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        return { success: false, error: data.error || 'Could not reset your password.' };
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Cannot connect to the authentication server.' };
    }
  };

  const signup = async (data: { name: string; email: string; phone: string; password: string; otp: string }) => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Registration failed.' };
      }

      authRequestGeneration.current += 1;
      setUser(json.user);
      return { success: true };
    } catch {
      return { success: false, error: 'Cannot connect to authentication server.' };
    }
  };

  const login = async (email: string, pass: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: pass }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Incorrect email or password.' };
      }

      authRequestGeneration.current += 1;
      setUser(json.user);
      return { success: true };
    } catch {
      return { success: false, error: 'Cannot connect to authentication server.' };
    }
  };

  const updateProfile = async (updatedData: Partial<User>) => {
    if (!user) return { success: false, error: 'Not authenticated.' };
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_profile', email: user.email, profileData: updatedData }),
      });
      const json = await response.json();
      if (response.status === 401) {
        authRequestGeneration.current += 1;
        setUser(null);
        router.push('/login?reason=expired');
        return { success: false, error: 'Your session has expired. Please sign in again.' };
      }
      if (!response.ok || !json.success) {
        return { success: false, error: json.error || 'Could not update your profile.' };
      }
      if (json.user) setUser(json.user);
      return { success: true };
    } catch {
      return { success: false, error: 'Could not connect to the profile service.' };
    }
  };

  const changePassword = async (oldPass: string, newPass: string, otp: string) => {
    if (!user) return { success: false, error: 'Not authenticated.' };

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'change_password', email: user.email, oldPassword: oldPass, newPassword: newPass, otp }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to update password.' };
      }
      return { success: true };
    } catch {
      return { success: false, error: 'Cannot connect to authentication server.' };
    }
  };

  const logout = () => {
    authRequestGeneration.current += 1;
    setUser(null);
    void fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, signup, sendEmailOtp, requestPasswordReset, resetPassword, updateProfile, changePassword, logout, isAuthenticated: !!user, isAuthLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};