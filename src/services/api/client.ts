import axios from 'axios';
import { apiURL } from '@/services/api/baseUrl';
import { storageKeys } from '@/utils/storageKeys';
import { toApiError } from './errors';

export const SESSION_EXPIRED_EVENT = 'resolve-ai-session-expired';

const api = axios.create({
  baseURL: apiURL,
  // No plano gratuito, o servidor pode levar cerca de 1 minuto para acordar.
  timeout: 70_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(storageKeys.token);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error);
    const token = localStorage.getItem(storageKeys.token);
    const sentToken = axios.isAxiosError(error)
      ? error.config?.headers.Authorization
      : undefined;
    // Senha errada no login também devolve 401, mas sem token enviado.
    if (apiError.status === 401 && token && sentToken === `Bearer ${token}`) {
      localStorage.removeItem(storageKeys.token);
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(apiError);
  }
);

export default api;
