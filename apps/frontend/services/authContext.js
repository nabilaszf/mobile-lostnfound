import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setUnauthorizedListener } from './api';
import { NetworkException, UnauthorizedException } from './errors';
import {
  ReadCacheStorage,
  TokenStorage,
  UserSnapshotStorage,
  WriteQueueStorage,
} from './storage';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [status, setStatus] = useState('restoring'); // 'restoring' | 'authenticated' | 'unauthenticated'
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState('');

  const clearSessionPreserveQueue = useCallback(async (notice = '') => {
    await Promise.all([
      TokenStorage.clear(),
      UserSnapshotStorage.clear(),
      ReadCacheStorage.clear(),
    ]);
    setToken(null);
    setUser(null);
    setStatus('unauthenticated');
    if (notice) setSessionExpiredNotice(notice);
  }, []);

  const persistSession = useCallback(async (nextToken, nextUser) => {
    await Promise.all([
      TokenStorage.set(nextToken),
      UserSnapshotStorage.set(nextUser),
    ]);
    setToken(nextToken);
    setUser(nextUser);
    setStatus('authenticated');
    setSessionExpiredNotice('');
  }, []);

  useEffect(() => {
    setUnauthorizedListener(() => {
      clearSessionPreserveQueue('Sesi berakhir (401). Silakan masuk kembali.');
    });
    return () => setUnauthorizedListener(null);
  }, [clearSessionPreserveQueue]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const storedToken = await TokenStorage.get();
        if (!storedToken) {
          if (active) setStatus('unauthenticated');
          return;
        }

        const cachedUser = await UserSnapshotStorage.get();
        if (active && cachedUser) {
          setToken(storedToken);
          setUser(cachedUser);
        }

        try {
          const me = await api.getMe(storedToken, { skipUnauthorizedHook: true });
          if (active && me) {
            await persistSession(storedToken, me);
          }
        } catch (err) {
          if (!active) return;
          if (err instanceof UnauthorizedException) {
            await clearSessionPreserveQueue('Sesi Anda telah kedaluwarsa. Silakan masuk kembali.');
          } else if (err instanceof NetworkException && cachedUser) {
            setStatus('authenticated');
          } else if (!cachedUser) {
            setStatus('unauthenticated');
          }
        }
      } catch {
        if (active) setStatus('unauthenticated');
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSessionPreserveQueue, persistSession]);

  const login = async (email, password) => {
    try {
      const data = await api.login({ email, password });
      if (!data?.token || !data?.user) {
        return { success: false, error: 'Respons login tidak lengkap.' };
      }
      await persistSession(data.token, data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Email atau kata sandi tidak cocok.',
        fieldErrors: err?.fieldErrors || null,
      };
    }
  };

  const register = async (payload) => {
    try {
      const data = await api.register(payload);
      if (data?.token && data?.user) {
        await persistSession(data.token, data.user);
        return { success: true, autoLogin: true, user: data.user };
      }
      return { success: true, autoLogin: false, email: payload.email };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Registrasi gagal.',
        fieldErrors: err?.fieldErrors || null,
      };
    }
  };

  const updateProfile = async (payload) => {
    if (!token) {
      return { success: false, error: 'Sesi tidak ditemukan.' };
    }
    try {
      const updated = await api.updateMe(payload, token);
      if (updated) {
        await persistSession(token, updated);
      }
      return { success: true, user: updated };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Gagal memperbarui profil.',
        fieldErrors: err?.fieldErrors || null,
      };
    }
  };

  const refreshProfile = async () => {
    if (!token) return null;
    try {
      const me = await api.getMe(token);
      if (me) {
        await persistSession(token, me);
      }
      return me;
    } catch {
      return null;
    }
  };

  const logout = async ({ clearQueue = false } = {}) => {
    await clearSessionPreserveQueue('');
    if (clearQueue) {
      await WriteQueueStorage.clear();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        profile: user,
        token,
        isLoading: status === 'restoring',
        isAuthenticated: status === 'authenticated' && !!user && !!token,
        sessionExpiredNotice,
        clearSessionExpiredNotice: () => setSessionExpiredNotice(''),
        login,
        register,
        updateProfile,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
