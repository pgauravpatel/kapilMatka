
import { createContext, useContext, useEffect, useState } from "react";
import api, { apiError } from "../../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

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
      .catch(() => {
        if (active) setUser(null);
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
    setUser(res.data.data.user);
    return res.data.data.user;
  };

  const register = async (data) => api.post("/auth/register", data);

  const verifyRegistration = async (data) => {
    const res = await api.post("/auth/register/verify", data);
    setUser(res.data.data.user);
    return res.data.data.user;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
    }
  };

  const refresh = async () => {
    try {
      const res = await getCurrentUser();
      setUser(res.data.data.user);
      return res.data.data.user;
    } catch (error) {
      setUser(null);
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
