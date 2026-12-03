import api from './api';

// The compiler API. compile/execute return every phase's output; execute also returns `execution`.

export const getExamples = (signal) => api.get('/compiler/examples', { signal }).then((r) => r.data.data.examples);
export const compileProgram = (source) => api.post('/compiler/compile', { source }).then((r) => r.data.data);
export const executeProgram = (source, customerId) =>
  api.post('/compiler/execute', customerId ? { source, customerId } : { source }).then((r) => r.data.data);
export const listRuns = (params, signal) => api.get('/compiler/history', { params, signal }).then((r) => r.data.data);
export const getRun = (id, signal) => api.get(`/compiler/history/${id}`, { signal }).then((r) => r.data.data.run);
