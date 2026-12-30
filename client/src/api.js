import axios from 'axios';

export const api = axios.create({
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error, fallbackMessage = 'Something went wrong. Please try again.') {
  const payload = error?.response?.data?.error;
  if (payload && typeof payload.message === 'string') {
    return {
      code: payload.code ?? 'ERROR',
      message: payload.message,
      details: payload.details && typeof payload.details === 'object' ? payload.details : {},
    };
  }
  return {
    code: 'NETWORK_ERROR',
    message: error?.response ? fallbackMessage : 'Cannot reach the server. Make sure the API is running.',
    details: {},
  };
}
