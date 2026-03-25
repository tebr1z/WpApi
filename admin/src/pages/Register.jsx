import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import PhoneVerificationOverlay from '../components/PhoneVerificationOverlay';
import { register } from '../services/api';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpGate, setOtpGate] = useState(null);
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password
      });
      setOtpGate({
        email: data.user?.email || form.email.trim(),
        phoneMasked: data.phoneMasked,
        password: form.password
      });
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
    <div className="relative mx-auto mt-12 max-w-md">
      {otpGate ? (
        <PhoneVerificationOverlay
          email={otpGate.email}
          password={otpGate.password}
          phoneMasked={otpGate.phoneMasked}
          onSuccess={onOtpSuccess}
          title="Təsdiq kodu"
          intro="Daxil etdiyiniz nömrəyə WhatsApp ilə 6 rəqəmli kod göndərilmişdir. Kodu yazdıqdan sonra hesabınız aktiv olacaq və panelə daxil olacaqsınız."
        />
      ) : null}

      <Card title="Yeni hesab">
        <div className="mb-5 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-3 text-sm leading-relaxed text-slate-600">
          <p className="font-medium text-slate-800">Necə işləyir?</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-4">
            <li>Formu doldurun — təsdiq kodu qeyd etdiyiniz nömrəyə WhatsApp ilə göndərilir.</li>
            <li>Kodu daxil edənə qədər hesab tam aktiv olmur və panelə giriş açılmır.</li>
          </ul>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Mobil nömrə</label>
            <input
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Məsələn: 050 123 45 67"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Ad, soyad</label>
            <input
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Tam adınız"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">E-poçt</label>
            <input
              type="email"
              required
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="email@nümunə.az"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Şifrə (ən azı 6 simvol)</label>
            <input
              type="password"
              required
              minLength={6}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Göndərilir…' : 'Davam et — kodu göndər'}
          </Button>
          <p className="text-center text-sm text-slate-600">
            Artıq hesabınız var?{' '}
            <Link className="font-medium text-brand-700 hover:text-brand-800" to="/login">
              Daxil olun
            </Link>
          </p>
        </form>
      </Card>
    </div>
  );
}
