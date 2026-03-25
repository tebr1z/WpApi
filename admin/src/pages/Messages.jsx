import { useCallback, useEffect, useState } from 'react';
import {
  deleteScheduledMessage,
  fetchScheduledMessages,
  sendEmailMessage,
  sendManualMessage,
  scheduleMessage
} from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { ScheduledMessagesTable } from '../components/ScheduledMessagesTable';
import { toIsoFromLocalInput } from '../utils/format';

export default function Messages() {
  const [manual, setManual] = useState({
    userId: '',
    phone: '',
    message: ''
  });
  const [sched, setSched] = useState({
    phone: '',
    message: '',
    sendDate: ''
  });
  const [msgManual, setMsgManual] = useState('');
  const [emailForm, setEmailForm] = useState({ toEmail: '', subject: '', message: '' });
  const [emailStatus, setEmailStatus] = useState('');
  const [msgSched, setMsgSched] = useState('');
  const [loadingM, setLoadingM] = useState(false);
  const [loadingE, setLoadingE] = useState(false);
  const [loadingS, setLoadingS] = useState(false);

  const [scheduledItems, setScheduledItems] = useState([]);
  const [scheduledTotal, setScheduledTotal] = useState(0);
  const [schedLoading, setSchedLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [listRefreshing, setListRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const loadScheduled = useCallback(async () => {
    try {
      const params = { limit: 200, offset: 0 };
      if (statusFilter === 'pending' || statusFilter === 'sent') {
        params.status = statusFilter;
      }
      const res = await fetchScheduledMessages(params);
      setScheduledItems(res.items || []);
      setScheduledTotal(res.total ?? 0);
    } catch (e) {
      console.error(e);
    } finally {
      setSchedLoading(false);
      setListRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadScheduled();
  }, [loadScheduled]);

  useEffect(() => {
    const id = setInterval(() => loadScheduled(), 30000);
    return () => clearInterval(id);
  }, [loadScheduled]);

  const submitManual = async (e) => {
    e.preventDefault();
    setMsgManual('');
    setLoadingM(true);
    try {
      await sendManualMessage({
        userId: manual.userId.trim(),
        phone: manual.phone.trim(),
        message: manual.message.trim()
      });
      setMsgManual('Mesaj göndərildi və loga yazıldı.');
      setManual((m) => ({ ...m, message: '' }));
    } catch (e) {
      setMsgManual(e.message);
    } finally {
      setLoadingM(false);
    }
  };

  const submitSchedule = async (e) => {
    e.preventDefault();
    setMsgSched('');
    setLoadingS(true);
    try {
      const iso = toIsoFromLocalInput(sched.sendDate);
      if (!iso) throw new Error('Tarix seçin');
      await scheduleMessage({
        phone: sched.phone.trim(),
        message: sched.message.trim(),
        sendDate: iso
      });
      setMsgSched('Planlaşdırıldı.');
      setSched((s) => ({ ...s, phone: '', message: '', sendDate: '' }));
      await loadScheduled();
    } catch (e) {
      setMsgSched(e.message);
    } finally {
      setLoadingS(false);
    }
  };

  const submitEmail = async (e) => {
    e.preventDefault();
    setEmailStatus('');
    setLoadingE(true);
    try {
      await sendEmailMessage({
        toEmail: emailForm.toEmail.trim(),
        subject: emailForm.subject.trim(),
        message: emailForm.message.trim()
      });
      setEmailStatus('Email göndərildi.');
      setEmailForm((f) => ({ ...f, message: '' }));
    } catch (e2) {
      setEmailStatus(e2.message);
    } finally {
      setLoadingE(false);
    }
  };

  const refreshList = () => {
    setListRefreshing(true);
    loadScheduled();
  };

  const handleDeleteScheduled = async (row) => {
    const ok = window.confirm(
      row.status === 'pending'
        ? 'Bu planlaşdırılmış mesajı silmək (ləğv etmək) istəyirsiniz?'
        : 'Bu qeydi siyahıdan silmək istəyirsiniz?'
    );
    if (!ok) return;
    setDeletingId(row.id);
    try {
      await deleteScheduledMessage(row.id);
      await loadScheduled();
    } catch (e) {
      window.alert(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <PageHeader title="Mesaj göndərmə" subtitle="Manual, planlaşdırılmış və siyahı" />

      <div className="grid gap-8 lg:grid-cols-2">
        <Card title="Manual mesaj">
          <form onSubmit={submitManual} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">userId</label>
              <input
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                value={manual.userId}
                onChange={(e) => setManual((m) => ({ ...m, userId: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Telefon</label>
              <input
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={manual.phone}
                onChange={(e) => setManual((m) => ({ ...m, phone: e.target.value }))}
                placeholder="994501234567"
              />
            </div>
            <p className="text-xs text-slate-500">
              Göndərmə panel hesabınıza qoşulmuş tək WhatsApp nömrənizdən olacaq (Dashboard → WhatsApp qoşulması).
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mesaj</label>
              <textarea
                required
                rows={4}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={manual.message}
                onChange={(e) => setManual((m) => ({ ...m, message: e.target.value }))}
              />
            </div>
            {msgManual && (
              <p className={`text-sm ${msgManual.includes('göndərildi') ? 'text-emerald-700' : 'text-red-600'}`}>{msgManual}</p>
            )}
            <Button type="submit" disabled={loadingM} className="w-full">
              {loadingM ? 'Göndərilir…' : 'Göndər'}
            </Button>
          </form>
        </Card>

        <Card title="Planlaşdırılmış mesaj">
          <form onSubmit={submitSchedule} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Telefon</label>
              <input
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={sched.phone}
                onChange={(e) => setSched((s) => ({ ...s, phone: e.target.value }))}
                placeholder="994501234567"
              />
            </div>
            <p className="text-xs text-slate-500">
              Planlaşdırılmış mesaj da eyni qoşulmuş WhatsApp hesabından gedəcək.
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mesaj</label>
              <textarea
                required
                rows={4}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={sched.message}
                onChange={(e) => setSched((s) => ({ ...s, message: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Göndərilmə tarixi</label>
              <input
                required
                type="datetime-local"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={sched.sendDate}
                onChange={(e) => setSched((s) => ({ ...s, sendDate: e.target.value }))}
              />
            </div>
            {msgSched && (
              <p className={`text-sm ${msgSched.includes('Planlaşdırıldı') ? 'text-emerald-700' : 'text-red-600'}`}>{msgSched}</p>
            )}
            <Button type="submit" disabled={loadingS} className="w-full">
              {loadingS ? 'Saxlanır…' : 'Planlaşdır'}
            </Button>
          </form>
        </Card>
      </div>

      <div className="mt-8">
        <Card title="Mail göndərmə">
          <form onSubmit={submitEmail} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Alıcı email</label>
              <input
                required
                type="email"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={emailForm.toEmail}
                onChange={(e) => setEmailForm((f) => ({ ...f, toEmail: e.target.value }))}
                placeholder="example@company.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mövzu</label>
              <input
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={emailForm.subject}
                onChange={(e) => setEmailForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Xatırlatma"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Mesaj</label>
              <textarea
                required
                rows={5}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={emailForm.message}
                onChange={(e) => setEmailForm((f) => ({ ...f, message: e.target.value }))}
              />
            </div>
            {emailStatus && (
              <p className={`text-sm ${emailStatus.includes('göndərildi') ? 'text-emerald-700' : 'text-red-600'}`}>
                {emailStatus}
              </p>
            )}
            <Button type="submit" disabled={loadingE}>
              {loadingE ? 'Göndərilir…' : 'Mail göndər'}
            </Button>
          </form>
        </Card>
      </div>

      <div className="mt-10">
        <Card title="Planlaşdırılmış mesajlar">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Ümumi: <strong>{scheduledTotal}</strong> qeyd — gözləyən və göndərilmiş
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setSchedLoading(true);
                }}
              >
                <option value="">Hamısı</option>
                <option value="pending">Yalnız gözləyən</option>
                <option value="sent">Yalnız göndərilmiş</option>
              </select>
              <Button type="button" variant="secondary" onClick={refreshList} disabled={listRefreshing}>
                {listRefreshing ? 'Yenilənir…' : 'Yenilə'}
              </Button>
            </div>
          </div>
          <ScheduledMessagesTable
            items={scheduledItems}
            loading={schedLoading}
            onDelete={handleDeleteScheduled}
            deletingId={deletingId}
          />
        </Card>
      </div>
    </div>
  );
}
