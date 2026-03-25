import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import {
  adminDeleteUser,
  adminVerifyUserEmail,
  adminVerifyUserPhone,
  fetchAdminUsers,
  postAdminBroadcast
} from '../services/api';
import { formatDate } from '../utils/format';

function parsePhones(text) {
  return String(text || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 5);
}

function meFromStorage() {
  try {
    return JSON.parse(localStorage.getItem('authUser') || 'null');
  } catch {
    return null;
  }
}

export default function AdminPanel() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msgText, setMsgText] = useState('');
  const [phonesText, setPhonesText] = useState('');
  const [broadcastStatus, setBroadcastStatus] = useState('');
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const me = useMemo(() => meFromStorage(), []);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const data = await fetchAdminUsers();
      setUsers(data || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submitBroadcast = async (e) => {
    e.preventDefault();
    setBroadcastStatus('');
    const phones = parsePhones(phonesText);
    if (!msgText.trim()) {
      setBroadcastStatus('Mesaj yazın.');
      return;
    }
    if (phones.length === 0) {
      setBroadcastStatus('Ən azı bir telefon nömrəsi (hər sətirdə bir).');
      return;
    }
    setSending(true);
    try {
      const res = await postAdminBroadcast({ message: msgText.trim(), phones });
      setBroadcastStatus(`Göndərildi: ${res.okCount}/${res.total} nömrə.`);
      setMsgText('');
    } catch (err) {
      setBroadcastStatus(err.message || 'Xəta');
    } finally {
      setSending(false);
    }
  };

  const runUserAction = async (userId, fn) => {
    setActionError('');
    setBusyId(userId);
    try {
      await fn(userId);
      await load();
    } catch (e) {
      setActionError(e.message || 'Xəta');
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyEmail = (id) => runUserAction(id, adminVerifyUserEmail);
  const handleVerifyPhone = (id) => runUserAction(id, adminVerifyUserPhone);

  const handleDelete = async (u) => {
    if (u.isMasterAdmin || u.id === me?.id) return;
    if (
      !window.confirm(
        `${u.email} hesabını silmək istədiyinizə əminsiniz? Abunəliklər, loglar və mail ayarları da silinəcək.`
      )
    ) {
      return;
    }
    await runUserAction(u.id, adminDeleteUser);
  };

  return (
    <div>
      <PageHeader
        title="Admin paneli"
        subtitle="İstifadəçilər: email/telefon təsdiqi və hesab silmə; kütləvi mesaj (qoşulmuş WhatsAppınızdan)"
        onRefresh={load}
        refreshing={loading}
      />

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}
      {actionError && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{actionError}</div>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <Card title="İstifadəçilər və WhatsApp">
          {loading ? (
            <p className="text-sm text-slate-500">Yüklənir…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="pb-2 pr-2 font-medium">Email</th>
                    <th className="pb-2 pr-2 font-medium">Ad</th>
                    <th className="pb-2 pr-2 font-medium">Telefon</th>
                    <th className="pb-2 pr-2 font-medium">Rol</th>
                    <th className="pb-2 pr-2 font-medium">Email</th>
                    <th className="pb-2 pr-2 font-medium">Tel</th>
                    <th className="pb-2 pr-2 font-medium">WA nömrə</th>
                    <th className="pb-2 pr-2 font-medium">Qoşulma</th>
                    <th className="pb-2 font-medium">Əməliyyat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {users.map((u) => {
                    const rowBusy = busyId === u.id;
                    const actionBusy = busyId !== null;
                    const emailOk = !!u.emailVerifiedAt;
                    const phoneOk = !!u.phoneVerifiedAt;
                    const canDelete = !u.isMasterAdmin && u.id !== me?.id;
                    return (
                      <tr key={u.id}>
                        <td className="py-2 pr-2 font-mono text-xs">{u.email}</td>
                        <td className="py-2 pr-2">{u.name}</td>
                        <td className="py-2 pr-2 font-mono text-xs">{u.phone}</td>
                        <td className="py-2 pr-2">
                          {u.isMasterAdmin ? (
                            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs font-medium text-violet-900">
                              master
                            </span>
                          ) : u.role === 'admin' ? (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">{u.role}</span>
                          ) : (
                            <span className="text-xs text-slate-600">{u.role}</span>
                          )}
                        </td>
                        <td className="py-2 pr-2">
                          {emailOk ? <Badge variant="sent">təsdiqli</Badge> : <Badge variant="pending">gözləyir</Badge>}
                        </td>
                        <td className="py-2 pr-2">
                          {phoneOk ? <Badge variant="sent">təsdiqli</Badge> : <Badge variant="pending">gözləyir</Badge>}
                        </td>
                        <td className="py-2 pr-2 font-mono text-xs">
                          {u.whatsappPhoneE164 ? `+${u.whatsappPhoneE164}` : '—'}
                        </td>
                        <td className="py-2 pr-2 text-xs text-slate-500">
                          {u.whatsappLinkedAt ? formatDate(u.whatsappLinkedAt) : '—'}
                        </td>
                        <td className="py-2 align-top">
                          <div className="flex min-w-[140px] flex-col gap-1">
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={actionBusy || emailOk}
                              className="!px-2 !py-1 text-xs"
                              onClick={() => handleVerifyEmail(u.id)}
                            >
                              {rowBusy ? '…' : 'Email təsdiq'}
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={actionBusy || phoneOk}
                              className="!px-2 !py-1 text-xs"
                              onClick={() => handleVerifyPhone(u.id)}
                            >
                              {rowBusy ? '…' : 'Tel təsdiq'}
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={actionBusy || !canDelete}
                              className="!px-2 !py-1 text-xs border-red-200 text-red-700 hover:bg-red-50"
                              title={
                                u.isMasterAdmin
                                  ? 'Master silinə bilməz'
                                  : u.id === me?.id
                                    ? 'Öz hesabınızı silə bilməzsiniz'
                                    : 'Hesabı sil'
                              }
                              onClick={() => handleDelete(u)}
                            >
                              {rowBusy ? '…' : 'Sil'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Kütləvi mesaj (admin WhatsApp)">
          <p className="mb-4 text-xs text-slate-500">
            <strong>Öz</strong> Dashboard-da qoşduğunuz WhatsApp nömrənizdən göndərilir. Hədəf nömrələri aşağıda yazın
            (hər sətirdə bir, ölkə kodu ilə).
          </p>
          <form onSubmit={submitBroadcast} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mesaj</label>
              <textarea
                required
                rows={4}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Mesaj mətni..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Telefon nömrələri</label>
              <textarea
                rows={8}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
                value={phonesText}
                onChange={(e) => setPhonesText(e.target.value)}
                placeholder={'994501234567\n994507654321'}
              />
            </div>
            {broadcastStatus && (
              <p
                className={`text-sm ${broadcastStatus.includes('Göndərildi') ? 'text-emerald-700' : 'text-red-600'}`}
              >
                {broadcastStatus}
              </p>
            )}
            <Button type="submit" disabled={sending} className="w-full">
              {sending ? 'Göndərilir…' : 'Göndər'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
