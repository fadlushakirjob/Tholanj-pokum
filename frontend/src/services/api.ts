import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

function normalizeApiBaseUrl(rawUrl?: string): string {
  const base = (rawUrl || 'http://localhost:8000/api').trim().replace(/\/+$/, '');
  return base.endsWith('/api') ? base : `${base}/api`;
}

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const TOKEN_STORAGE_KEY = 'tp_tokens';
export const AUTH_EXPIRED_EVENT = 'tp:auth-expired';

export interface StoredTokens {
  access: string;
  refresh: string;
}

export function getStoredTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens: StoredTokens | null): void {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const tokens = getStoredTokens();
  if (tokens?.access && config.headers) {
    config.headers.Authorization = `Bearer ${tokens.access}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

async function requestTokenRefresh(refreshToken: string) {
  try {
    return await axios.post(
      `${API_BASE_URL}/auth/token/refresh/`,
      { refresh: refreshToken },
      { timeout: 60000 }
    );
  } catch (err) {
    const axiosErr = err as AxiosError;
    // Retry once on network / Render cold-start 5xx errors
    if (!axiosErr.response || axiosErr.response.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      return axios.post(
        `${API_BASE_URL}/auth/token/refresh/`,
        { refresh: refreshToken },
        { timeout: 60000 }
      );
    }
    throw err;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (error.response?.status !== 401 || !originalRequest || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Do not attempt refresh on auth endpoints themselves
    const url = originalRequest.url || '';
    if (url.includes('/auth/login/') || url.includes('/auth/register/') || url.includes('/auth/token/refresh/')) {
      return Promise.reject(error);
    }

    const tokens = getStoredTokens();
    if (!tokens?.refresh) {
      setStoredTokens(null);
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({
          resolve: (newToken: string) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            resolve(api(originalRequest));
          },
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      // Re-read in case another tab refreshed just before us
      const latestTokens = getStoredTokens();
      const refreshToUse = latestTokens?.refresh || tokens.refresh;

      const resp = await requestTokenRefresh(refreshToUse);
      const updatedTokens: StoredTokens = {
        access: resp.data.access,
        refresh: resp.data.refresh || refreshToUse,
      };
      setStoredTokens(updatedTokens);
      processQueue(null, updatedTokens.access);
      if (originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${updatedTokens.access}`;
      }
      return api(originalRequest);
    } catch (refreshError) {
      const axiosRefreshErr = refreshError as AxiosError;
      const status = axiosRefreshErr.response?.status;
      processQueue(refreshError, null);
      // Only clear stored session when the backend explicitly rejects the refresh token (400/401)
      if (status === 400 || status === 401) {
        setStoredTokens(null);
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default api;
