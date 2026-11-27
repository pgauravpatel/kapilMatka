import { createContext, useContext, useEffect, useState } from 'react';
import api, { apiError } from '../../services/api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    let active=true;
    api.get('/auth/me').then(res=>{if(active)setUser(res.data.data.user)}).catch(()=>{if(active)setUser(null)}).finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[]);

  const login=async (data)=>{const res=await api.post('/auth/login',data);setUser(res.data.data.user);return res.data.data.user};
  const register=async (data)=>{const res=await api.post('/auth/register',data);setUser(res.data.data.user);return res.data.data.user};
  const logout=async ()=>{try{await api.post('/auth/logout')}finally{setUser(null)}};
  const refresh=async ()=>{try{const res=await api.get('/auth/me');setUser(res.data.data.user);return res.data.data.user}catch(error){setUser(null);throw error}};

  return <AuthContext.Provider value={{user,setUser,login,logout,register,refresh,loading,isAuthenticated:!!user,apiError}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
export default AuthProvider;
