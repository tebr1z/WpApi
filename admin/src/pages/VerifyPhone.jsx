import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import PhoneVerificationOverlay from '../components/PhoneVerificationOverlay';

export default function VerifyPhone() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [step, setStep] = useState('form');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const onUnlock = (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Zəhmət olmasa e-poçt və şifrəni daxil edin.');
      return;
    }
    setStep('otp');
  };

  const onOtpSuccess = (data) => {
    localStorage.setItem('authToken', data.token);
    localStorage.setItem('authUser', JSON.stringify(data.user));
    navigate('/', { replace: true });
  };

  return (
    <div className="relative mx-auto mt-12 max-w-md">
      {step === 'otp' ? (
        <PhoneVerificationOverlay
          email={email.trim()}
          password={password}
          onSuccess={onOtpSuccess}
          title="Təsdiq kodu"
          intro="WhatsApp ilə göndərilmiş kodu daxil edin. Kod təsdiqlənəndən sonra avtomatik olaraq panelə yönləndiriləcəksiniz."
        />
      ) : (
        <Card title="Təsdiq kodunu daxil edin">
          <p className="mb-4 text-sm leading-relaxed text-slate-600">
            Əvvəl hesabınızın e-poçtunu və şifrəsini yazın. Sonra «Davam et» düyməsi ilə kod pəncərəsi açılacaq.
          </p>
          <form onSubmit={onUnlock} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">E-poçt</label>
              <input
                type="email"
                required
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
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <Button type="submit" className="w-full">
              Davam et
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
