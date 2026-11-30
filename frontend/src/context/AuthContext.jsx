import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import * as authService from '@/services/authService';
import { SESSION_ENDED_EVENT } from '@/services/api';
import { tokenStorage } from '@/services/tokenStorage';

export const AuthContext = createContext(null);

// status: "loading" (checking a saved token) | "authenticated" | "unauthenticated"
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStorage.get() ? 'loading' : 'unauthenticated'));

  const endSession = useCallback((message) => {
    tokenStorage.clear();
    setUser(null);
    setStatus('unauthenticated');
    if (message) toast.error(message, { id: 'session-ended' });
  }, []);

  // Restore the session when the page loads with a saved token.
  useEffect(() => {
    if (!tokenStorage.get()) return undefined;
    let cancelled = false;
    authService
      .getCurrentUser()
      .then((currentUser) => {
        if (cancelled) return;
        setUser(currentUser);
        setStatus('authenticated');
      })
      .catch(() => {
        // An expired/invalid token is handled by the SESSION_ENDED event below.
        // Any other failure (for example the API is down) simply shows the login page.
        if (!cancelled) setStatus('unauthenticated');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // The API client reports sessions that ended (expired, invalid, suspended).
  useEffect(() => {
    const onSessionEnded = (event) => endSession(event.detail?.message);
    window.addEventListener(SESSION_ENDED_EVENT, onSessionEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onSessionEnded);
  }, [endSession]);

  const login = useCallback(async ({ email, password, rememberMe }) => {
    const result = await authService.login({ email, password, rememberMe });
    tokenStorage.set(result.token, rememberMe);
    setUser(result.user);
    setStatus('authenticated');
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout(); // records the logout in the audit log
    } catch {
      /* log out locally even if the server cannot be reached */
    }
    endSession();
  }, [endSession]);

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
