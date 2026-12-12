
import { createContext, useContext, useEffect, useState } from "react";
import api, { apiError } from "../../services/api";

const AuthContext = createContext(null);
const USER_SESSION_KEY = 'kapil-matka:auth-user';
const TOKEN_SESSION_KEY = 'kapil-matka:auth-token';

function readCachedUser() {
  try {
    return JSON.parse(window.sessionStorage.getItem(USER_SESSION_KEY)) || null;
  } catch {
    return null;
  }
}

function saveSessionValue(key, value) {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {}
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(readCachedUser);
  const [loading, setLoading] = useState(true);

  const setUser = (nextUser) => {
    setUserState(nextUser);
    if (nextUser) {
      saveSessionValue(USER_SESSION_KEY, JSON.stringify(nextUser));
    } else {
      saveSessionValue(USER_SESSION_KEY, null);
    }
  };

  const clearSession = () => {
    saveSessionValue(TOKEN_SESSION_KEY, null);
    setUser(null);
  };

  const getCurrentUser = () =>
    api.get("/auth/me", {
      headers: {
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    });

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((res) => {
        if (active) setUser(res.data.data.user);
      })
      .catch((error) => {
        if (active && error?.response?.status === 401) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (data) => {
    const res = await api.post("/auth/login", data);
    saveSessionValue(TOKEN_SESSION_KEY, res.data.data.token);
    setUser(res.data.data.user);
    return res.data.data.user;
  };

  const register = async (data) => api.post("/auth/register", data);

  const verifyRegistration = async (data) => {
    const res = await api.post("/auth/register/verify", data);
    saveSessionValue(TOKEN_SESSION_KEY, res.data.data.token);
    setUser(res.data.data.user);
    return res.data.data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      clearSession();
    }
  };

  const refresh = async () => {
    try {
      const res = await getCurrentUser();
      setUser(res.data.data.user);
      return res.data.data.user;
    } catch (error) {
      if (error?.response?.status === 401) clearSession();
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        login,
        logout,
        register,
        verifyRegistration,
        refresh,
        loading,
        isAuthenticated: !!user,
        apiError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export default AuthProvider;
