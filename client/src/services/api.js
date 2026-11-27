import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

export function apiError(error) {
  return error?.response?.data?.message || error?.message || 'Unable to connect to the server.';
}

export default api;
