import api from './api';

// Every function returns the useful part of the response. `signal` lets a request be cancelled.

export const listCustomers = (params, signal) => api.get('/customers', { params, signal }).then((r) => r.data.data);
export const getCustomer = (id, signal) => api.get(`/customers/${id}`, { signal }).then((r) => r.data.data.customer);
export const createCustomer = (body) => api.post('/customers', body).then((r) => r.data.data.customer);
export const updateCustomer = (id, body) => api.put(`/customers/${id}`, body).then((r) => r.data.data.customer);
