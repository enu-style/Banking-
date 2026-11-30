import axios from 'axios';
import { tokenStorage } from './tokenStorage';

// Fired when the server says the session is over, so the app can log the user out.
export const SESSION_ENDED_EVENT = 'auth:session-ended';

const SESSION_MESSAGES = {
  TOKEN_EXPIRED: 'Your session has expired. Please sign in again.',
  TOKEN_INVALID: 'Your session is no longer valid. Please sign in again.',
  USER_SUSPENDED: 'Your account has been suspended. Contact the administrator.',
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach the token to every request.
api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired, invalid or suspended session ends the login everywhere.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const code = error.response?.data?.code;
    if (SESSION_MESSAGES[code]) {
      window.dispatchEvent(
        new CustomEvent(SESSION_ENDED_EVENT, { detail: { code, message: SESSION_MESSAGES[code] } })
      );
    }
    return Promise.reject(error);
  }
);

export default api;
