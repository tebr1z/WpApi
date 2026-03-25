import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import PhoneVerificationOverlay from '../components/PhoneVerificationOverlay';
import { login } from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpGate, setOtpGate] = useState(null);
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login({ email: email.trim(), password });
      if (!data || typeof data !== 'object') {
        setError('Server cavabı alınmadı — API ünvanı və şəbəkəni yoxlayın.');
        return;
      }
      if (data.needsPhoneVerification) {
        setOtpGate({
          email: data.email,
          phoneMasked: data.phoneMasked,
          password
        });
        return;
      }
      if (!data.token || !data.user) {
        setError('Giriş cavabı natamamdır — yenidən cəhd edin.');
        return;
      }
      localStorage.setItem('authToken', data.token);
      localStorage.setItem('authUser', JSON.stringify(data.user));
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onOtpSuccess = (data) => {
    localStorage.setItem('authToken', data.token);
    localStorage.setItem('authUser', JSON.stringify(data.user));
    setOtpGate(null);
    navigate('/', { replace: true });
  };

  return (
    <div className="relative mx-auto mt-16 max-w-md">
      {otpGate ? (
        <PhoneVerificationOverlay
          email={otpGate.email}
          password={otpGate.password}
          phoneMasked={otpGate.phoneMasked}
          onSuccess={onOtpSuccess}
          title="Telefon təsdiqi"
          intro="Şifrəniz düzgündür. Nömrənizə göndərilmiş WhatsApp kodunu daxil edin. Kod təsdiqlənənə qədər panelə keçid mümkün deyil."
        />
      ) : null}

      <Card title="Daxil ol">
        <p className="mb-4 text-sm text-slate-600">
          E-poçt və şifrənizi daxil edin. Telefon təsdiqi gözlənilirsə, növbəti addımda kod soruşulacaq.
        </p>
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">E-poçt</label>
            <input
              type="email"
              required
              autoComplete="email"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="email@nümunə.az"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Şifrə</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Yoxlanılır…' : 'Daxil ol'}
          </Button>
          <p className="text-center text-sm text-slate-600">
            Hesabınız yoxdur?{' '}
            <Link className="font-medium text-brand-700 hover:text-brand-800" to="/register">
              Qeydiyyatdan keçin
            </Link>
          </p>
          <p className="text-center text-xs text-slate-500">
            <Link className="text-slate-600 underline-offset-2 hover:underline" to="/verify-phone">
              Kodu daxil etmək üçün ayrıca səhifə
            </Link>
          </p>
        </form>
      </Card>
    </div>
  );
}
