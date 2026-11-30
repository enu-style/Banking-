import api from './api';

// Every function returns the "data" part of the API response.

export async function login({ email, password, rememberMe }) {
  const { data } = await api.post('/auth/login', { email, password, rememberMe });
  return data.data; // { token, user }
}

export async function logout() {
  await api.post('/auth/logout');
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me');
  return data.data.user;
}
