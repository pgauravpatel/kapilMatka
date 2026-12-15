import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/api`
    : '/api',
  withCredentials: true,
});

let memoryVisitorId = null;

function getForumVisitorId() {
  const storageKey = 'kapil-matka:forum-visitor-id';
  try {
    const storedId = window.localStorage.getItem(storageKey);
    if (storedId && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(storedId)) return storedId;
  } catch {}

  if (!memoryVisitorId) {
    if (window.crypto?.randomUUID) {
      memoryVisitorId = window.crypto.randomUUID();
    } else if (window.crypto?.getRandomValues) {
      const bytes = window.crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
      memoryVisitorId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    } else {
      return null;
    }
  }
  try {
    window.localStorage.setItem(storageKey, memoryVisitorId);
  } catch {}
  return memoryVisitorId;
}

api.interceptors.request.use(config => {
  let token = null;
  try {
    token = window.sessionStorage.getItem('kapil-matka:auth-token');
  } catch {}
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const visitorId = getForumVisitorId();
  if (visitorId) config.headers['X-Forum-Visitor-Id'] = visitorId;
  return config;
});

export function apiError(error) {
  return error?.response?.data?.message ||
    error?.message ||
    'Unable to connect to the server.';
}

export default api;

