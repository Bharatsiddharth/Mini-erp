import axios from 'axios';

export const TOKEN_KEY = 'st_token';

const apiRoot = (import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/i, '');
const api = axios.create({ baseURL: `${apiRoot}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      localStorage.removeItem(TOKEN_KEY);
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login');
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) =>
  err.response?.data?.message || (err.request ? 'Cannot reach the server. Check your connection.' : err.message);

// { 'items.0.quantity': 'message', gstin: 'message' }
export const fieldErrors = (err) =>
  Object.fromEntries((err.response?.data?.errors || []).filter((e) => e.field).map((e) => [e.field, e.message]));

export default api;
