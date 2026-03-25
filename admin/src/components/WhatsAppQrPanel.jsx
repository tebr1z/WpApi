import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  fetchMe,
  fetchWhatsAppQr,
  fetchWhatsAppSessions,
  requestWhatsAppNewQr,
  sendEmailVerificationCode,
  verifyEmailCode
} from '../services/api';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { Card } from './Card';

const POLL_MS = 2000;

/**
 * Hər panel istifadəçisi üçün tək WhatsApp qoşulması (user id ilə sessiya).
 * Email təsdiqi (master SMTP) olmadan QR göstərilmir.
 */
export function WhatsAppQrPanel() {
  const [me, setMe] = useState(null);
  const [meLoading, setMeLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [qr, setQr] = useState(null);
  const [loadingText, setLoadingText] = useState(null);
  const [pollError, setPollError] = useState('');
  const [newQrLoading, setNewQrLoading] = useState(false);
  const [waInfo, setWaInfo] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [sendBusy, setSendBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [sentHint, setSentHint] = useState(false);

  const emailGate = me && !me.isMasterAdmin && !me.emailVerified;

  const refreshMe = useCallback(async () => {
    try {
      const u = await fetchMe();
      setMe(u);
      if (u) {
        const raw = JSON.parse(localStorage.getItem('authUser') || 'null');
        if (raw && raw.id === u.id) {
          localStorage.setItem('authUser', JSON.stringify({ ...raw, ...u }));
        }
      }
    } catch {
      setMe(null);
    } finally {
      setMeLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const loadSessions = useCallback(async () => {
    if (emailGate) {
      setWaInfo(null);
      return;
    }
    try {
      const rows = await fetchWhatsAppSessions();
      setWaInfo(rows?.[0] || null);
    } catch {
      setWaInfo(null);
    }
  }, [emailGate]);

  const poll = useCallback(async () => {
    if (emailGate) {
      setPollError('');
      return;
    }
    try {
      setPollError('');
      const qrData = await fetchWhatsAppQr();
      setReady(!!qrData.ready);
      if (qrData.ready) {
        setQr(null);
        setLoadingText(null);
        loadSessions();
        return;
      }
      let displayUrl = qrData.qr || null;
      if (!displayUrl && qrData.qrRaw) {
        try {
          displayUrl = await QRCode.toDataURL(qrData.qrRaw, { width: 280, margin: 2 });
        } catch (e) {
          console.error('QR brauzer fallback:', e);
        }
      }
      setQr(displayUrl);
      setLoadingText(qrData.loading || (displayUrl ? null : 'QR hazırlanır...'));
    } catch (e) {
      setPollError(e.message || 'Serverə qoşulmaq mümkün olmadı. İnternet və ya API ünvanını yoxlayın.');
    }
  }, [emailGate, loadSessions]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (emailGate) return undefined;
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll, emailGate]);

  const handleNewQr = async () => {
    if (emailGate) return;
    setNewQrLoading(true);
    try {
      await requestWhatsAppNewQr();
      setQr(null);
      setLoadingText('Yeni QR hazırlanır...');
      poll();
    } catch (e) {
      setPollError(e.message);
    } finally {
      setNewQrLoading(false);
    }
  };

  const openModal = () => {
    setModalOpen(true);
    setCode('');
    setModalError('');
    setSentHint(false);
  };

  const closeModal = () => {
    setModalOpen(false);
    setCode('');
    setModalError('');
    setSendBusy(false);
    setVerifyBusy(false);
  };

  useEffect(() => {
    if (!modalOpen) return;
    let cancelled = false;
    (async () => {
      setSendBusy(true);
      setModalError('');
      try {
        await sendEmailVerificationCode();
        if (!cancelled) setSentHint(true);
      } catch (e) {
        if (!cancelled) setModalError(e.message || 'Kod göndərilmədi');
      } finally {
        if (!cancelled) setSendBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [modalOpen]);

  const handleResendCode = async () => {
    setModalError('');
    setSendBusy(true);
    try {
      await sendEmailVerificationCode();
      setSentHint(true);
    } catch (e) {
      setModalError(e.message || 'Kod göndərilmədi');
    } finally {
      setSendBusy(false);
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    const c = String(code).replace(/\D/g, '').slice(0, 4);
    if (c.length !== 4) {
      setModalError('4 rəqəmli kodu daxil edin');
      return;
    }
    setVerifyBusy(true);
    setModalError('');
    try {
      const data = await verifyEmailCode({ code: c });
      const u = data?.user;
      if (u) {
        const raw = JSON.parse(localStorage.getItem('authUser') || 'null');
        if (raw && raw.id === u.id) {
          localStorage.setItem('authUser', JSON.stringify({ ...raw, ...u }));
        }
        setMe(u);
      }
      closeModal();
      await refreshMe();
    } catch (e) {
      setModalError(e.message || 'Təsdiq alınmadı');
    } finally {
      setVerifyBusy(false);
    }
  };

  const numLabel = waInfo?.phoneNumber ? `+${waInfo.phoneNumber}` : 'qoşulmayıb';

  if (meLoading) {
    return (
      <Card title="WhatsApp ilə əlaqə">
        <div className="flex min-h-[120px] items-center justify-center">
          <Spinner className="h-10 w-10 border-brand-500" />
        </div>
      </Card>
    );
  }

  if (!me) {
    return (
      <Card title="WhatsApp ilə əlaqə">
        <p className="text-sm text-red-700">Profil yüklənmədi — səhifəni yeniləyin və ya yenidən daxil olun.</p>
      </Card>
    );
  }

  return (
    <>
      <Card title="WhatsApp ilə əlaqə">
        {emailGate && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-medium">Email təsdiqi tələb olunur</p>
            <p className="mt-1 text-amber-900/90">
              QR kodu görmək üçün qeydiyyat emailinizi təsdiqləyin. Kod master admin SMTP ayarı ilə göndərilir.
            </p>
            <div className="mt-3">
              <Button type="button" onClick={openModal}>
                Təsdiqlə
              </Button>
            </div>
          </div>
        )}

        <div className={emailGate ? 'pointer-events-none select-none opacity-40' : ''}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600">
              Hesabınıza bağlı nömrə:{' '}
              <span className="font-mono text-slate-800">{emailGate ? '—' : numLabel}</span>
              {!emailGate &&
                (waInfo?.ready ? (
                  <span className="ml-2 text-emerald-600">· aktiv</span>
                ) : (
                  <span className="ml-2 text-amber-600">· gözləyir</span>
                ))}
            </p>
            <Button type="button" variant="secondary" onClick={loadSessions} disabled={emailGate}>
              Yenilə
            </Button>
          </div>

          <p className="mb-4 text-sm leading-relaxed text-slate-500">
            Aşağıdakı QR kodu telefonunuzda WhatsApp tətbiqində açın:{' '}
            <strong>Parametrlər → Qoşulmuş cihazlar → Cihaz əlavə et</strong>. İlk dəfə bəzən 1–2 dəqiqə çəkə bilər.
          </p>

          {pollError && !emailGate && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{pollError}</div>
          )}

          {emailGate ? (
            <div className="relative flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10">
              <p className="max-w-sm text-center text-sm text-slate-600">
                Email təsdiqlənənə qədər QR kodu göstərilmir. Yuxarıdakı «Təsdiqlə» düyməsindən istifadə edin.
              </p>
            </div>
          ) : ready ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
                <span className="font-medium text-emerald-800">WhatsApp hazırdır — mesajlar bu nömrədən gedəcək</span>
              </div>
              <Button type="button" variant="secondary" onClick={handleNewQr} disabled={newQrLoading}>
                {newQrLoading ? 'Hazırlanır…' : 'Yeni QR kod'}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 animate-pulse rounded-full bg-amber-400" />
                <span className="text-sm text-slate-700">{loadingText || 'QR gözlənilir...'}</span>
              </div>

              {qr ? (
                <div className="mx-auto max-w-[280px] rounded-xl bg-white p-4 shadow-inner ring-1 ring-slate-200">
                  <img src={qr} alt="WhatsApp QR" className="h-auto w-full" />
                  <p className="mt-3 text-center text-xs text-slate-600">QR kodu WhatsApp ilə skan edin</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10">
                  <Spinner className="h-10 w-10 border-brand-500" />
                  <p className="mt-3 text-sm text-slate-500">İlk dəfə 1–2 dəqiqə çəkə bilər</p>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-verify-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 id="email-verify-title" className="text-lg font-semibold text-slate-900">
              Email təsdiqi
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Poçt qutusuna göndərilən <strong>4 rəqəmli</strong> kodu daxil edin.
            </p>
            {sendBusy && !sentHint && (
              <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <Spinner className="h-4 w-4" />
                <span>Kod göndərilir…</span>
              </div>
            )}
            {sentHint && !sendBusy && (
              <p className="mt-3 text-sm text-emerald-700">Kod email ünvanınıza göndərildi.</p>
            )}
            {modalError && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{modalError}</p>
            )}
            <form onSubmit={handleVerifySubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="email-otp" className="mb-1 block text-sm font-medium text-slate-700">
                  Təsdiq kodu
                </label>
                <input
                  id="email-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={code}
                  onChange={(ev) => setCode(ev.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-lg tracking-[0.3em] outline-none ring-brand-500 focus:ring-2"
                  placeholder="0000"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={verifyBusy || sendBusy}>
                  {verifyBusy ? 'Yoxlanır…' : 'Təsdiqlə'}
                </Button>
                <Button type="button" variant="secondary" onClick={handleResendCode} disabled={sendBusy || verifyBusy}>
                  Kodu yenidən göndər
                </Button>
                <Button type="button" variant="secondary" onClick={closeModal}>
                  Bağla
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
