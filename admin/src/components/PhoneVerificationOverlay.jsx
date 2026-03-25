import { useState, useEffect } from 'react';
import { Button } from './Button';
import { verifyPhone, resendPhoneOtp } from '../services/api';

export default function PhoneVerificationOverlay({
  email,
  password,
  phoneMasked,
  onSuccess,
  title = 'Telefon təsdiqi',
  intro = 'WhatsApp ilə göndərilmiş 6 rəqəmli kodu aşağıya yazın. Təsdiq tamamlanana qədər panelə giriş bağlıdır.'
}) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendHint, setResendHint] = useState('');

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const blockEscape = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => window.removeEventListener('keydown', blockEscape, true);
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResendHint('');
    setLoading(true);
    try {
      const data = await verifyPhone({ email: email.trim(), code: otp.trim() });
      onSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setError('');
    setResendHint('');
    if (!password || !String(password).trim()) {
      setError(
        'Kodu yenidən göndərmək üçün şifrə lazımdır. Səhifəni yeniləyib qeydiyyat və ya giriş mərhələsində eyni şifrə ilə yenidən cəhd edin, və ya «Kodu daxil etmək» linkindən istifadə edin.'
      );
      return;
    }
    setLoading(true);
    try {
      await resendPhoneOtp({ email: email.trim(), password: String(password) });
      setResendHint('Yeni kod göndərildi — WhatsApp mesajlarınızı yoxlayın.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-verify-title"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
        <h2 id="phone-verify-title" className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{intro}</p>
        {phoneMasked ? (
          <p className="mt-2 rounded-md bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
            Göndərilən nömrə: <span className="font-mono font-medium text-slate-800">{phoneMasked}</span>
          </p>
        ) : null}
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-slate-700" htmlFor="otp-input">
            6 rəqəmli kod
          </label>
          <input
            id="otp-input"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-center text-lg font-mono tracking-[0.35em]"
            placeholder="• • • • • •"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
          />
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {resendHint ? <p className="text-sm text-emerald-700">{resendHint}</p> : null}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Yoxlanılır…' : 'Təsdiqlə və davam et'}
          </Button>
          <Button type="button" variant="secondary" disabled={loading} className="w-full" onClick={onResend}>
            Kodu yenidən göndər
          </Button>
        </form>
        <p className="mt-4 border-t border-slate-100 pt-3 text-center text-[11px] leading-snug text-slate-400">
          Təhlükəsizlik üçün bu addımı keçmədən panelə keçid mümkün deyil.
        </p>
      </div>
    </div>
  );
}
