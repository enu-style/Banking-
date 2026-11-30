import api from './api';

export const listUsers = (params, signal) => api.get('/users', { params, signal }).then((r) => r.data.data);
export const updateUser = (id, body) => api.put(`/users/${id}`, body).then((r) => r.data.data.user);
export const registerEmployee = (body) => api.post('/auth/register', body).then((r) => r.data.data.user);
export const listAuditLogs = (params, signal) => api.get('/audit-logs', { params, signal }).then((r) => r.data.data);
