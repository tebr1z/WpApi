import { useCallback, useEffect, useState } from 'react';
import {
  createSubscription,
  deleteSubscription,
  fetchSubscriptions,
  fetchWhatsAppSessions,
  sendSubscriptionReminder,
  updateSubscription
} from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDate, isoToLocalInput, toIsoFromLocalInput } from '../utils/format';

function normalizeTime(t) {
  if (t == null || t === '') return '09:00';
  const s = String(t);
  return s.length >= 5 ? s.slice(0, 5) : s;
}

const emptyForm = () => ({
  userId: '',
  phone: '',
  startDate: '',
  endDate: '',
  noEndDate: false,
  emailEnabled: false,
  recipientEmail: '',
  reminderMessage1: '',
  reminderMessage2: '',
  reminderMessage3: '',
  reminder1DaysBefore: 3,
  reminder1Time: '09:00',
  reminder2DaysBefore: 1,
  reminder2Time: '12:00',
  reminder3DaysBefore: 0,
  reminder3Time: '22:00',
  maxReminders: 3,
  reminderDays: 3
});

function rowToEditForm(row) {
  const hasEnd = Boolean(row.endDate);
  return {
    userId: row.userId || '',
    phone: row.phone || '',
    startDate: isoToLocalInput(row.startDate),
    endDate: row.endDate ? isoToLocalInput(row.endDate) : '',
    noEndDate: !hasEnd,
    emailEnabled: !!row.emailEnabled,
    recipientEmail: row.recipientEmail || '',
    reminderMessage1: row.reminderMessage1 ?? '',
    reminderMessage2: row.reminderMessage2 ?? '',
    reminderMessage3: row.reminderMessage3 ?? '',
    reminder1DaysBefore: row.reminder1DaysBefore ?? 3,
    reminder1Time: normalizeTime(row.reminder1Time),
    reminder2DaysBefore: row.reminder2DaysBefore ?? 1,
    reminder2Time: normalizeTime(row.reminder2Time),
    reminder3DaysBefore: row.reminder3DaysBefore ?? 0,
    reminder3Time: normalizeTime(row.reminder3Time),
    maxReminders: row.maxReminders ?? 3,
    reminderDays: row.reminderDays ?? 3
  };
}

function endingSlotCount(maxReminders) {
  return Math.min(3, Math.max(1, Number(maxReminders) || 1));
}

function EndingSlotFields({ form, setForm, slot }) {
  const dKey = `reminder${slot}DaysBefore`;
  const tKey = `reminder${slot}Time`;
  const mKey = `reminderMessage${slot}`;
  return (
    <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/50 p-3">
      <p className="text-xs font-semibold text-slate-800">Xatırlatma {slot}</p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-xs text-slate-600">
            Bitmədən neçə gün əvvəl (0 = bitmə günü)
          </label>
          <input
            type="number"
            min={0}
            max={365}
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            value={form[dKey]}
            onChange={(e) => setForm((f) => ({ ...f, [dKey]: e.target.value }))}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-600">Saat</label>
          <input
            type="time"
            className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            value={form[tKey]}
            onChange={(e) => setForm((f) => ({ ...f, [tKey]: e.target.value }))}
          />
        </div>
      </div>
      <div>
        <label className="mb-1 block text-xs text-slate-600">Mesaj</label>
        <textarea
          className="min-h-[72px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          value={form[mKey]}
          onChange={(e) => setForm((f) => ({ ...f, [mKey]: e.target.value }))}
        />
      </div>
    </div>
  );
}

function endingFullySent(row) {
  if (!row.endingSoon531) return false;
  const max = Math.min(3, row.maxReminders || 3);
  for (let i = 1; i <= max; i += 1) {
    if (!row[`reminderSlot${i}SentAt`]) return false;
  }
  return true;
}

function recurringSlotSentForCurrentCycle(row, slot) {
  if (!row?.nextBillingAt) return false;
  const sentAt = row[`recurringSlot${slot}BillingAt`];
  if (!sentAt) return false;
  return new Date(sentAt).getTime() === new Date(row.nextBillingAt).getTime();
}

export default function Subscriptions() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(emptyForm);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsRow, setSettingsRow] = useState(null);
  const [settingsForm, setSettingsForm] = useState(emptyForm);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  const [sendingId, setSendingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [waSessions, setWaSessions] = useState([]);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await fetchSubscriptions();
      setList(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    try {
      const rows = await fetchWhatsAppSessions();
      setWaSessions(Array.isArray(rows) ? rows : []);
    } catch {
      setWaSessions([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  function buildPayload(f) {
    const endIso = f.noEndDate ? null : toIsoFromLocalInput(f.endDate);
    return {
      userId: f.userId.trim(),
      phone: f.phone.trim(),
      emailEnabled: !!f.emailEnabled,
      recipientEmail: f.emailEnabled ? (f.recipientEmail || '').trim() || null : null,
      startDate: toIsoFromLocalInput(f.startDate),
      endDate: endIso,
      reminderMessage1: (f.reminderMessage1 || '').trim(),
      reminderMessage2: (f.reminderMessage2 || '').trim(),
      reminderMessage3: (f.reminderMessage3 || '').trim(),
      reminder1DaysBefore: Math.min(365, Math.max(0, Number(f.reminder1DaysBefore) || 0)),
      reminder1Time: normalizeTime(f.reminder1Time),
      reminder2DaysBefore: Math.min(365, Math.max(0, Number(f.reminder2DaysBefore) || 0)),
      reminder2Time: normalizeTime(f.reminder2Time),
      reminder3DaysBefore: Math.min(365, Math.max(0, Number(f.reminder3DaysBefore) || 0)),
      reminder3Time: normalizeTime(f.reminder3Time),
      monthlyReminderDay: null,
      maxReminders: Math.min(3, Math.max(1, Number(f.maxReminders) || 3)),
      reminderDays: Number(f.reminderDays) || 3
    };
  }

  const validateBeforeSubmit = (f) => {
    if (!f.noEndDate && !f.endDate) {
      return 'Bitmə tarixi seçin və ya "Bitmə yoxdur" işarələyin.';
    }
    if (f.emailEnabled && !String(f.recipientEmail || '').trim()) {
      return 'Mail aktivdirsə alıcı email doldurulmalıdır.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const v = validateBeforeSubmit(form);
    if (v) {
      setFormError(v);
      return;
    }
    setSaving(true);
    try {
      await createSubscription(buildPayload(form));
      setForm(emptyForm());
      await load();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const openSettings = (row) => {
    setSettingsRow(row);
    setSettingsForm(rowToEditForm(row));
    setSettingsError('');
    setSettingsOpen(true);
  };

  const closeSettings = () => {
    setSettingsOpen(false);
    setSettingsRow(null);
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    if (!settingsRow) return;
    setSettingsError('');
    const v = validateBeforeSubmit(settingsForm);
    if (v) {
      setSettingsError(v);
      return;
    }
    setSettingsSaving(true);
    try {
      await updateSubscription(settingsRow.id, buildPayload(settingsForm));
      closeSettings();
      await load();
    } catch (e) {
      setSettingsError(e.message);
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSendNow = async (row) => {
    if (row.status !== 'active') {
      window.alert('Abunəlik aktiv deyil.');
      return;
    }
    if (row.endingSoon531 && endingFullySent(row)) {
      window.alert('Seçilmiş xatırlatmalar artıq göndərilib.');
      return;
    }
    const ok = window.confirm('Növbəti xatırlatmanı indi göndərmək?');
    if (!ok) return;
    setSendingId(row.id);
    try {
      await sendSubscriptionReminder(row.id);
      await load();
    } catch (e) {
      window.alert(e.message);
    } finally {
      setSendingId(null);
    }
  };

  const handleDelete = async (row) => {
    const ok = window.confirm(`Bu abunəliyi silmək istəyirsən?\n${row.userId} — ${row.phone}`);
    if (!ok) return;
    setDeletingId(row.id);
    try {
      await deleteSubscription(row.id);
      if (settingsOpen && settingsRow?.id === row.id) closeSettings();
      await load();
    } catch (e) {
      window.alert(e.message);
    } finally {
      setDeletingId(null);
    }
  };

  const hasEndForm = !form.noEndDate;
  const waPanel = waSessions[0] || null;

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner className="h-10 w-10" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Abunəliklər"
        subtitle="Bitmə: gün + saat slotları; bitmə yox: hər ay üçün eyni slot qaydası"
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        refreshing={refreshing}
      />

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Card title="Yeni abunəlik">
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && <p className="text-sm text-red-600">{formError}</p>}

              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={form.noEndDate}
                  onChange={(e) => setForm((f) => ({ ...f, noEndDate: e.target.checked }))}
                />
                Bitmə tarixi yoxdur — «bitirdim» deyənə qədər hər ay xatırlatma
              </label>

              {hasEndForm ? (
                <p className="text-xs text-slate-600">
                  Bitmə tarixini seçin; hər xatırlatma üçün <strong>neçə gün əvvəl</strong> və{' '}
                  <strong>hansı saatda</strong> göndərilsin yazın (məs. son 3 gün → 3; bitmə günü günorta → 0 və
                  12:00). Saat üçün server vaxtı / <code className="text-xs">CRON_TZ</code> istifadə olunur.
                </p>
              ) : (
                <p className="text-xs text-slate-600">
                  Bu rejimdə hər ayın növbəti ödəniş tarixinə qədər <strong>1/2/3 slot</strong> (məs. 5 gün, 3 gün,
                  son gün) göndərilir və abunəlik silinənə qədər davam edir.
                </p>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">userId</label>
                <input
                  required
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={form.userId}
                  onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}
                  placeholder="user-001"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Telefon</label>
                <input
                  required
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="994501234567"
                />
              </div>
              <p className="text-xs text-slate-500">
                Xatırlatmalar panel hesabınıza qoşulmuş tək WhatsApp nömrənizdən göndərilir (
                {waPanel?.phoneNumber ? `+${waPanel.phoneNumber}` : 'Dashboard-da QR ilə qoşun'}
                {waPanel?.ready ? ', hazır' : ''}).
              </p>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={!!form.emailEnabled}
                  onChange={(e) => setForm((f) => ({ ...f, emailEnabled: e.target.checked }))}
                />
                Mailə də xatırlatma göndər
              </label>
              {form.emailEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Alıcı email</label>
                  <input
                    type="email"
                    required
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={form.recipientEmail}
                    onChange={(e) => setForm((f) => ({ ...f, recipientEmail: e.target.value }))}
                    placeholder="example@company.com"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Başlanğıc</label>
                <input
                  required
                  type="datetime-local"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>

              {hasEndForm && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Bitmə tarixi</label>
                  <input
                    required
                    type="datetime-local"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={form.endDate}
                    onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                  />
                </div>
              )}

              {hasEndForm ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Neçə xatırlatma olsun? (1–3 — seçdiyiniz qədər blok açılır)
                    </label>
                    <select
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      value={form.maxReminders}
                      onChange={(e) => setForm((f) => ({ ...f, maxReminders: Number(e.target.value) }))}
                    >
                      <option value={1}>1 xatırlatma</option>
                      <option value={2}>2 xatırlatma</option>
                      <option value={3}>3 xatırlatma</option>
                    </select>
                  </div>
                  {Array.from({ length: endingSlotCount(form.maxReminders) }, (_, i) => (
                    <EndingSlotFields key={i + 1} form={form} setForm={setForm} slot={i + 1} />
                  ))}
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Neçə xatırlatma olsun? (1–3 — seçdiyiniz qədər blok açılır)
                    </label>
                    <select
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      value={form.maxReminders}
                      onChange={(e) => setForm((f) => ({ ...f, maxReminders: Number(e.target.value) }))}
                    >
                      <option value={1}>1 xatırlatma</option>
                      <option value={2}>2 xatırlatma</option>
                      <option value={3}>3 xatırlatma</option>
                    </select>
                  </div>
                  {Array.from({ length: endingSlotCount(form.maxReminders) }, (_, i) => (
                    <EndingSlotFields key={i + 1} form={form} setForm={setForm} slot={i + 1} />
                  ))}
                  <p className="text-xs text-slate-500">
                    Hər ay eyni slot qaydası işləyir (məs. son 5 gün, son 3 gün, son gün).
                  </p>
                </>
              )}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? 'Saxlanır…' : 'Əlavə et'}
              </Button>
            </form>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card title="Cədvəl">
            {list.length === 0 ? (
              <EmptyState />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-500">
                      <th className="pb-2 pr-2 font-medium">User</th>
                      <th className="pb-2 pr-2 font-medium">Telefon</th>
                      <th className="pb-2 pr-2 font-medium">WhatsApp (hesabınız)</th>
                      <th className="pb-2 pr-2 font-medium">Mail</th>
                      <th className="pb-2 pr-2 font-medium">Rejim</th>
                      <th className="pb-2 pr-2 font-medium">Xatırlatma 1/2/3</th>
                      <th className="pb-2 pr-2 font-medium">Başlanğıc</th>
                      <th className="pb-2 pr-2 font-medium">Bitmə</th>
                      <th className="pb-2 pr-2 font-medium">Status</th>
                      <th className="pb-2 font-medium">Əməliyyat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {list.map((row) => (
                      <tr key={row.id}>
                        <td className="max-w-[100px] py-3 pr-2 font-mono text-xs text-slate-800">
                          {row.userId}
                        </td>
                        <td className="py-3 pr-2">{row.phone}</td>
                        <td className="py-3 pr-2 text-xs text-slate-600">
                          {waPanel?.phoneNumber ? `+${waPanel.phoneNumber}` : '—'}{' '}
                          <span className="text-slate-400">
                            ({waPanel?.ready ? 'hazır' : 'qoşulmayıb'})
                          </span>
                        </td>
                        <td className="py-3 pr-2 text-xs text-slate-600">
                          {row.emailEnabled ? row.recipientEmail || 'aktiv' : '—'}
                        </td>
                        <td className="py-3 pr-2 text-slate-600">
                          {row.endingSoon531
                            ? 'Bitmə (slotlar)'
                            : row.staggeredMonthlyFromStart && !row.endDate
                              ? 'Aylıq sonsuz'
                              : row.monthlyReminderDay != null
                                ? `Ayın ${row.monthlyReminderDay}`
                                : '—'}
                        </td>
                        <td className="py-3 pr-2 whitespace-nowrap font-mono text-xs text-slate-600">
                          {row.endingSoon531 || (row.staggeredMonthlyFromStart && !row.endDate) ? (
                            <>
                              {[1, 2, 3].map((slot) => {
                                const max = Math.min(3, row.maxReminders || 3);
                                if (slot > max) return null;
                                const sent = row.endingSoon531
                                  ? row[`reminderSlot${slot}SentAt`]
                                  : recurringSlotSentForCurrentCycle(row, slot);
                                return (
                                  <span key={slot} className="mr-1 inline-block">
                                    {sent ? '✓' : '·'}
                                    {slot}
                                  </span>
                                );
                              })}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 pr-2 text-slate-600">{formatDate(row.startDate)}</td>
                        <td className="py-3 pr-2 text-slate-600">{formatDate(row.endDate)}</td>
                        <td className="py-3 pr-2">
                          <Badge variant={row.status}>{row.status}</Badge>
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1">
                            <Button
                              type="button"
                              variant="secondary"
                              className="!px-2 !py-1 text-xs"
                              disabled={
                                sendingId === row.id ||
                                row.status !== 'active' ||
                                (row.endingSoon531 && endingFullySent(row))
                              }
                              onClick={() => handleSendNow(row)}
                            >
                              {sendingId === row.id ? '…' : 'İndi göndər'}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="!px-2 !py-1 text-xs"
                              onClick={() => openSettings(row)}
                            >
                              Ayarlar
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="!px-2 !py-1 text-xs !text-red-600"
                              disabled={deletingId === row.id}
                              onClick={() => handleDelete(row)}
                            >
                              {deletingId === row.id ? 'Silinir…' : 'Sil'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {settingsOpen && settingsRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 text-lg font-semibold text-slate-900">Abunəlik ayarları</h3>
            {settingsError && <p className="mb-3 text-sm text-red-600">{settingsError}</p>}
            <form onSubmit={saveSettings} className="space-y-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={settingsForm.noEndDate}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, noEndDate: e.target.checked }))}
                />
                Bitmə tarixi yoxdur
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">userId</label>
                <input
                  required
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={settingsForm.userId}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, userId: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Telefon</label>
                <input
                  required
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <p className="text-xs text-slate-500">
                Xatırlatmalar həmişə hesabınıza qoşulmuş WhatsApp nömrənizdən göndərilir.
              </p>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={!!settingsForm.emailEnabled}
                  onChange={(e) =>
                    setSettingsForm((f) => ({ ...f, emailEnabled: e.target.checked }))
                  }
                />
                Mailə də xatırlatma göndər
              </label>
              {settingsForm.emailEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Alıcı email</label>
                  <input
                    type="email"
                    required
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={settingsForm.recipientEmail}
                    onChange={(e) =>
                      setSettingsForm((f) => ({ ...f, recipientEmail: e.target.value }))
                    }
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Başlanğıc</label>
                <input
                  required
                  type="datetime-local"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  value={settingsForm.startDate}
                  onChange={(e) => setSettingsForm((f) => ({ ...f, startDate: e.target.value }))}
                />
              </div>
              {!settingsForm.noEndDate && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Bitmə</label>
                  <input
                    required
                    type="datetime-local"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={settingsForm.endDate}
                    onChange={(e) => setSettingsForm((f) => ({ ...f, endDate: e.target.value }))}
                  />
                </div>
              )}

              {!settingsForm.noEndDate ? (
                <>
                  <p className="text-xs text-slate-600">
                    Hər slot üçün bitmədən neçə gün əvvəl və hansı saatda göndərilsin — mesajı ayrıca yazın.
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Neçə xatırlatma olsun? (1–3 — seçdiyiniz qədər blok açılır)
                    </label>
                    <select
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      value={settingsForm.maxReminders}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, maxReminders: Number(e.target.value) }))
                      }
                    >
                      <option value={1}>1 xatırlatma</option>
                      <option value={2}>2 xatırlatma</option>
                      <option value={3}>3 xatırlatma</option>
                    </select>
                  </div>
                  {Array.from({ length: endingSlotCount(settingsForm.maxReminders) }, (_, i) => (
                    <EndingSlotFields key={i + 1} form={settingsForm} setForm={setSettingsForm} slot={i + 1} />
                  ))}
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Neçə xatırlatma olsun? (1–3 — seçdiyiniz qədər blok açılır)
                    </label>
                    <select
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      value={settingsForm.maxReminders}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, maxReminders: Number(e.target.value) }))
                      }
                    >
                      <option value={1}>1 xatırlatma</option>
                      <option value={2}>2 xatırlatma</option>
                      <option value={3}>3 xatırlatma</option>
                    </select>
                  </div>
                  {Array.from({ length: endingSlotCount(settingsForm.maxReminders) }, (_, i) => (
                    <EndingSlotFields key={i + 1} form={settingsForm} setForm={setSettingsForm} slot={i + 1} />
                  ))}
                  <p className="text-xs text-slate-500">
                    Hər ay eyni slot qaydası işləyir (məs. son 5 gün, son 3 gün, son gün).
                  </p>
                </>
              )}

              {!settingsForm.noEndDate && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Köhnə: bitməyə neçə gün qalmış
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={settingsForm.reminderDays}
                    onChange={(e) => setSettingsForm((f) => ({ ...f, reminderDays: e.target.value }))}
                  />
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button type="submit" className="flex-1" disabled={settingsSaving}>
                  {settingsSaving ? 'Saxlanır…' : 'Saxla'}
                </Button>
                <Button type="button" variant="secondary" onClick={closeSettings}>
                  Ləğv
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
