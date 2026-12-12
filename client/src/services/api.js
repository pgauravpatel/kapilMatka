import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/api`
    : '/api',
  withCredentials: true,
});

api.interceptors.request.use(config => {
  let token = null;
  try {
    token = window.sessionStorage.getItem('kapil-matka:auth-token');
  } catch {}
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function apiError(error) {
  return error?.response?.data?.message ||
    error?.message ||
    'Unable to connect to the server.';
}

export default api;

