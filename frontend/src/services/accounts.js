import api from './api';

export const listAccounts = (params, signal) => api.get('/accounts', { params, signal }).then((r) => r.data.data);
export const getAccount = (id, signal) => api.get(`/accounts/${id}`, { signal }).then((r) => r.data.data.account);
export const getAccountByNumber = (number, signal) =>
  api.get(`/accounts/number/${encodeURIComponent(number)}`, { signal }).then((r) => r.data.data.account);
export const createAccount = (body) => api.post('/accounts', body).then((r) => r.data.data.account);
export const updateAccountStatus = (id, body) => api.put(`/accounts/${id}/status`, body).then((r) => r.data.data.account);
export const listAccountTransactions = (id, params, signal) =>
  api.get(`/accounts/${id}/transactions`, { params, signal }).then((r) => r.data.data);
