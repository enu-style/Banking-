import api from './api';
import { filenameFromDisposition } from '@/utils/download';

export const listTransactions = (params, signal) => api.get('/transactions', { params, signal }).then((r) => r.data.data);
export const getTransaction = (id, signal) => api.get(`/transactions/${id}`, { signal }).then((r) => r.data.data.transaction);
export const deposit = (body) => api.post('/transactions/deposit', body).then((r) => r.data.data.receipt);
export const withdraw = (body) => api.post('/transactions/withdraw', body).then((r) => r.data.data.receipt);

// CSV statement. With responseType "blob", even error responses arrive as a Blob,
// so the JSON error is unpacked to let getErrorMessage() read it.
export async function exportStatement(params) {
  try {
    const response = await api.get('/transactions/export', { params, responseType: 'blob' });
    const filename = filenameFromDisposition(response.headers['content-disposition'], 'statement.csv');
    return { blob: response.data, filename };
  } catch (error) {
    if (error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        /* not JSON: keep the generic message */
      }
    }
    throw error;
  }
}
