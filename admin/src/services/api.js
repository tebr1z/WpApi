import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '';

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60000
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const msg =
      err.response?.data?.error ||
      err.response?.data?.message ||
      err.message ||
      'Xəta baş verdi';
    return Promise.reject(new Error(msg));
  }
);

/** Abunəliklər */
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

/** Mesajlar */
export async function sendManualMessage(payload) {
  const { data } = await api.post('/api/send-message', payload);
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
