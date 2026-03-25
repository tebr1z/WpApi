import axios from 'axios';

/** VITE_API_URL bəzən `http://localhost:3000/api` yazılır — o zaman `/api/auth/...` ikiqat `/api/api` olur (404). */
function normalizeApiBase(raw) {
  if (raw == null || raw === '') return '';
  let s = String(raw).trim().replace(/\/+$/, '');
  if (s.endsWith('/api')) s = s.slice(0, -4);
  return s;
}

const baseURL = normalizeApiBase(import.meta.env.VITE_API_URL);

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status;
    const apiCode = err.response?.data?.code;
    const errText = String(err.response?.data?.error || '');
    if (
      status === 403 &&
      apiCode === 'EMAIL_NOT_VERIFIED'
    ) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Xəta baş verdi';
      return Promise.reject(new Error(msg));
    }
    if (
      status === 403 &&
      (apiCode === 'PHONE_NOT_VERIFIED' || errText.includes('Telefon təsdiqlən'))
    ) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('authUser');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
    // 401 — token yoxdur, müddəti bitib və ya JWT_SECRET deploy-da dəyişib: yenidən giriş
    if (status === 401 && typeof window !== 'undefined') {
      const path = window.location.pathname || '';
      if (!['/login', '/register', '/verify-phone'].includes(path)) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('authUser');
        window.location.replace('/login');
      }
    }
    const msg =
      err.response?.data?.error ||
      err.response?.data?.message ||
      err.message ||
      'Xəta baş verdi';
    return Promise.reject(new Error(msg));
  }
);

/** Abunəliklər */
export async function register(payload) {
  const { data } = await api.post('/api/auth/register', payload);
  return data.data;
}

export async function verifyPhone(payload) {
  const { data } = await api.post('/api/auth/verify-phone', payload);
  return data.data;
}

export async function resendPhoneOtp(payload) {
  const { data } = await api.post('/api/auth/resend-phone-otp', payload);
  return data.data;
}

export async function login(payload) {
  const { data } = await api.post('/api/auth/login', payload);
  const body = data?.data;
  if (body == null) {
    throw new Error(data?.error || 'Server cavabı alınmadı (data.data yoxdur)');
  }
  return body;
}

export async function fetchMe() {
  const { data } = await api.get('/api/auth/me');
  return data.data?.user;
}

export async function sendEmailVerificationCode() {
  const { data } = await api.post('/api/auth/send-email-verification');
  return data.data;
}

export async function verifyEmailCode(payload) {
  const { data } = await api.post('/api/auth/verify-email', payload);
  return data.data;
}

export async function fetchSubscriptions() {
  const { data } = await api.get('/api/subscriptions');
  return data.data;
}

export async function fetchExpiringSubscriptions(days = 3) {
  const { data } = await api.get('/api/subscriptions/expiring', { params: { days } });
  return data.data;
}

export async function createSubscription(payload) {
  const { data } = await api.post('/api/subscriptions', payload);
  return data.data;
}

export async function updateSubscription(id, payload) {
  const { data } = await api.patch(`/api/subscriptions/${id}`, payload);
  return data.data;
}

export async function deleteSubscription(id) {
  const { data } = await api.delete(`/api/subscriptions/${id}`);
  return data;
}

export async function sendSubscriptionReminder(id) {
  const { data } = await api.post(`/api/subscriptions/${id}/send-reminder`);
  return data;
}

export async function fetchWhatsAppSessions() {
  const { data } = await api.get('/api/wa/sessions');
  return data.data || [];
}

export async function createWhatsAppSession() {
  const { data } = await api.post('/api/wa/sessions');
  return data;
}

/** Mesajlar */
export async function sendManualMessage(payload) {
  const { data } = await api.post('/api/send-message', payload);
  return data;
}

export async function sendEmailMessage(payload) {
  const { data } = await api.post('/api/send-email', payload);
  return data;
}

export async function scheduleMessage(payload) {
  const { data } = await api.post('/api/schedule-message', payload);
  return data.data;
}

export async function fetchScheduledMessages(params = {}) {
  const { data } = await api.get('/api/scheduled-messages', { params });
  return data;
}

export async function deleteScheduledMessage(id) {
  const { data } = await api.delete(`/api/scheduled-messages/${id}`);
  return data;
}

export async function fetchMessageLogs(params = {}) {
  const { data } = await api.get('/api/messages', { params });
  return data;
}

export async function fetchHealth() {
  const { data } = await api.get('/api/health');
  return data;
}

/** WhatsApp Web — QR və status (köhnə panel API) */
export async function fetchWhatsAppStatus() {
  const { data } = await api.get('/api/status');
  return data;
}

export async function fetchWhatsAppQr() {
  const { data } = await api.get('/api/qr');
  return data;
}

export async function requestWhatsAppNewQr() {
  const { data } = await api.post('/api/new-qr');
  return data;
}

/** Mail settings */
export async function fetchMailSettings() {
  const { data } = await api.get('/api/mail-settings');
  return data.data;
}

export async function updateMailSettings(payload) {
  const { data } = await api.patch('/api/mail-settings', payload);
  return data.data;
}

export async function verifyMailSettings() {
  const { data } = await api.post('/api/mail-settings/verify');
  return data;
}

export async function sendMailTest(toEmail) {
  const { data } = await api.post('/api/mail-settings/test', { toEmail });
  return data;
}

/** Yalnız role=admin */
export async function fetchAdminUsers() {
  const { data } = await api.get('/api/admin/users');
  return data.data;
}

export async function adminVerifyUserEmail(userId) {
  const { data } = await api.post(`/api/admin/users/${userId}/verify-email`);
  return data.data;
}

export async function adminVerifyUserPhone(userId) {
  const { data } = await api.post(`/api/admin/users/${userId}/verify-phone`);
  return data.data;
}

export async function adminDeleteUser(userId) {
  const { data } = await api.delete(`/api/admin/users/${userId}`);
  return data.data;
}

export async function postAdminBroadcast(payload) {
  const { data } = await api.post('/api/admin/broadcast', payload);
  return data.data;
}
