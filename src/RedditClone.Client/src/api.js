import axios from 'axios';

export const api = axios.create({ baseURL: '/api', timeout: 20000 });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token && !config.url.startsWith('/auth/login') && !config.url.startsWith('/auth/register')) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});

api.interceptors.response.use(response => response, error => {
  const token = localStorage.getItem('token');
  if (error.response?.status === 401 && token && error.config?.headers?.Authorization === 'Bearer ' + token) {
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});

export function errorText(error) {
  const status = error?.response?.status;
  const data = error?.response?.data;
  if (typeof data === 'string' && data.length < 400 && !data.includes('<html')) return data;
  if (data?.message) return data.message;
  if (status === 403) return 'У вас нет прав на это действие.';
  if (status === 401) return 'Войдите в аккаунт, чтобы продолжить.';
  if (status === 404) return 'Страница не найдена.';
  if (status === 413) return 'Файл слишком большой. Выберите изображение до 5 МБ.';
  if (!status) return 'Нет связи с сервером. Проверьте подключение и повторите попытку.';
  return 'Не удалось выполнить действие. Попробуйте ещё раз.';
}

export function webUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function imageUrl(value) {
  if (!value) return null;
  if (/^\/api\/images\/[a-f0-9-]{36}$/i.test(value)) return value;
  return webUrl(value)?.href || null;
}
