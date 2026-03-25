import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/Card';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/Button';
import {
  fetchMailSettings,
  sendMailTest,
  updateMailSettings,
  verifyMailSettings
} from '../services/api';

const emptyForm = {
  enabled: true,
  host: '',
  port: 587,
  secure: false,
  user: '',
  pass: '',
  fromName: '',
  fromEmail: ''
};

export default function MailSettings() {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState('');
  const [testEmail, setTestEmail] = useState('');

  const load = useCallback(async () => {
    setStatus('');
    try {
      const data = await fetchMailSettings();
      setForm((f) => ({
        ...f,
        ...data,
        pass: ''
      }));
    } catch (e) {
      setStatus(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus('');
    try {
      const payload = {
        enabled: !!form.enabled,
        host: form.host,
        port: Number(form.port) || 587,
        secure: !!form.secure,
        user: form.user,
        fromName: form.fromName,
        fromEmail: form.fromEmail
      };
      if (form.pass && form.pass.trim()) payload.pass = form.pass;
      const updated = await updateMailSettings(payload);
      setForm((f) => ({ ...f, ...updated, pass: '' }));
      setStatus('SMTP ayarları saxlanıldı.');
    } catch (e2) {
      setStatus(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const verify = async () => {
    setVerifying(true);
    setStatus('');
    try {
      const res = await verifyMailSettings();
      setStatus(res.message || 'SMTP bağlantısı uğurludur.');
    } catch (e) {
      setStatus(e.message);
    } finally {
      setVerifying(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    setStatus('');
    try {
      const res = await sendMailTest(testEmail.trim());
      setStatus(res.message || 'Test email göndərildi.');
    } catch (e) {
      setStatus(e.message);
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Yüklənir…</p>;
  }

  return (
    <div>
      <PageHeader
        title="Mail settings"
        subtitle="SMTP məlumatlarını buradan yazın, yoxlayın və test email göndərin"
      />
      <Card title="SMTP ayarları">
        <form onSubmit={save} className="space-y-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={!!form.enabled}
              onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
            />
            SMTP aktivdir
          </label>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Host</label>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={form.host}
              onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))}
              placeholder="smtp.gmail.com"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Port</label>
              <input
                type="number"
                min={1}
                max={65535}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={form.port}
                onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))}
              />
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={!!form.secure}
                onChange={(e) => setForm((f) => ({ ...f, secure: e.target.checked }))}
              />
              Secure (SSL/TLS)
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">SMTP user</label>
            <input
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={form.user}
              onChange={(e) => setForm((f) => ({ ...f, user: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              SMTP password {form.hasPassword ? '(boş saxlasanız dəyişməz)' : ''}
            </label>
            <input
              type="password"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={form.pass}
              onChange={(e) => setForm((f) => ({ ...f, pass: e.target.value }))}
            />
            <p className="mt-1 text-xs text-slate-500">
              Google App Password boşluqlu yazılsa da qəbul edilir (məs: <code>mchl tctr suno lcsv</code>).
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">From name</label>
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={form.fromName}
                onChange={(e) => setForm((f) => ({ ...f, fromName: e.target.value }))}
                placeholder="WhatsApp Admin"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">From email</label>
              <input
                type="email"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={form.fromEmail}
                onChange={(e) => setForm((f) => ({ ...f, fromEmail: e.target.value }))}
                placeholder="no-reply@company.com"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input
              type="email"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Test email ünvanı"
            />
            <Button type="button" variant="secondary" onClick={verify} disabled={verifying}>
              {verifying ? 'Yoxlanır…' : 'Bağlantını yoxla'}
            </Button>
            <Button type="button" variant="secondary" onClick={sendTest} disabled={testing || !testEmail.trim()}>
              {testing ? 'Göndərilir…' : 'Test email göndər'}
            </Button>
          </div>

          {status ? <p className="text-sm text-slate-700">{status}</p> : null}

          <Button type="submit" disabled={saving}>
            {saving ? 'Saxlanır…' : 'Saxla'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
