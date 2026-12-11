import { createContext, useContext, useEffect, useState } from 'react';
import * as authApi from '../api/auth';
import { setScopeProfile } from '../api/scope';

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

  // Profil aktif menentukan lingkup data (guru -> kelasnya sendiri).
  useEffect(() => {
    setScopeProfile(profile);
  }, [profile]);

  const value = {
    profile,
    ready,
    isGuru: profile?.role === 'guru',
    isKepsek: profile?.role === 'kepsek',
    requestOtp: authApi.requestOtp,
    verifyOtp: async (email, code) => {
      const p = await authApi.verifyOtp(email, code);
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
