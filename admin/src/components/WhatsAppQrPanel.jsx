import { useCallback, useEffect, useState } from 'react';
import { fetchWhatsAppQr, fetchWhatsAppStatus, requestWhatsAppNewQr } from '../services/api';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { Card } from './Card';

const POLL_MS = 2000;

/**
 * WhatsApp QR kodunu veb səhifədə göstərir (terminal əvəzinə).
 */
export function WhatsAppQrPanel() {
  const [ready, setReady] = useState(false);
  const [qr, setQr] = useState(null);
  const [loadingText, setLoadingText] = useState(null);
  const [pollError, setPollError] = useState('');
  const [newQrLoading, setNewQrLoading] = useState(false);

  const poll = useCallback(async () => {
    try {
      setPollError('');
      const [st, qrData] = await Promise.all([fetchWhatsAppStatus(), fetchWhatsAppQr()]);
      setReady(!!st.ready);
      if (st.ready) {
        setQr(null);
        setLoadingText(null);
        return;
      }
      setQr(qrData.qr || null);
      setLoadingText(qrData.loading || (qrData.qr ? null : 'QR hazırlanır...'));
    } catch (e) {
      setPollError(e.message || 'Backend əlçatan deyil (port 3000?)');
    }
  }, []);

  useEffect(() => {
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  const handleNewQr = async () => {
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

  return (
    <Card title="WhatsApp qoşulması">
      <p className="mb-4 text-sm text-slate-500">
        QR kodu burada görünür — telefonda WhatsApp → <strong>Cihazlar</strong> → <strong>Cihaz əlavə et</strong> ilə skan edin.
        Terminalda QR göstərməyə ehtiyac yoxdur.
      </p>

      {pollError && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{pollError}</div>
      )}

      {ready ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            <span className="font-medium text-emerald-800">WhatsApp qoşulub — mesaj göndərə bilərsiniz</span>
          </div>
          <Button type="button" variant="secondary" onClick={handleNewQr} disabled={newQrLoading}>
            {newQrLoading ? 'Hazırlanır…' : 'Yeni QR (yenidən qoşul)'}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 animate-pulse rounded-full bg-amber-400" />
            <span className="text-sm text-slate-700">
              {loadingText || 'QR gözlənilir...'}
            </span>
          </div>

          {qr ? (
            <div className="mx-auto max-w-[280px] rounded-xl bg-white p-4 shadow-inner ring-1 ring-slate-200">
              <img src={qr} alt="WhatsApp QR" className="h-auto w-full" />
              <p className="mt-3 text-center text-xs text-slate-600">
                Bu kodu telefonunuzla skan edin
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 py-10">
              <Spinner className="h-10 w-10 border-brand-500" />
              <p className="mt-3 text-sm text-slate-500">İlk dəfə 30–60 saniyə çəkə bilər</p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
