import api from './api';

export const getSummary = (params, signal) => api.get('/dashboard/summary', { params, signal }).then((r) => r.data.data);
export const getStatistics = (params, signal) =>
  api.get('/dashboard/transaction-statistics', { params, signal }).then((r) => r.data.data);
