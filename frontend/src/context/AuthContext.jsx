import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService.js';
import { tokenStore } from '../services/api.js';

const AuthContext = createContext(null);
export default AuthContext;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    authService.me()
      .then((r) => { if (alive) setUser(r.user); })
      .catch((err) => {
        if (!alive) return;
        setUser(null);
        if (err.status === 401 || err.status === 403) tokenStore.clear();
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const finishSignIn = useCallback((r) => {
    if (r.token) tokenStore.set(r.token);
    setUser(r.user);
    return r.user;
  }, []);

  const login = useCallback(async (data) => finishSignIn(await authService.login(data)), [finishSignIn]);
  const sendSignupOtp = useCallback(async (data) => authService.sendSignupOtp(data), []);
  const verifySignupOtp = useCallback(async (data) => finishSignIn(await authService.verifySignupOtp(data)), [finishSignIn]);
  const register = useCallback(async (data) => finishSignIn(await authService.register(data)), [finishSignIn]);
  const googleLogin = useCallback(async (credential) => finishSignIn(await authService.googleLogin(credential)), [finishSignIn]);
  const appleLogin = useCallback(async (data) => finishSignIn(await authService.appleLogin(data)), [finishSignIn]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      tokenStore.clear();
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, setUser, loading, login, sendSignupOtp, verifySignupOtp, register, googleLogin, appleLogin, logout }),
    [user, loading, login, sendSignupOtp, verifySignupOtp, register, googleLogin, appleLogin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
