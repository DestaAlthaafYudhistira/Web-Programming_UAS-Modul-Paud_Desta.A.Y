import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth';

const AuthCtx = createContext(null);

export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const p = await authApi.currentProfile();
        if (mounted) setProfile(p);
      } catch {
        if (mounted) setProfile(null);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const value = {
    profile,
    ready,
    isGuru: profile?.role === 'guru',
    isKepsek: profile?.role === 'kepsek',
    login: async (email, password) => {
      const p = await authApi.login(email, password);
      setProfile(p);
      return p;
    },
    logout: async () => {
      await authApi.logout();
      setProfile(null);
    },
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
