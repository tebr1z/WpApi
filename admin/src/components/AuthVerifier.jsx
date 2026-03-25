import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchMe } from '../services/api';

/**
 * Qorunan marşrutlarda: serverdə telefon təsdiqi yoxdursa (köhnə token daxil) heç bir səhifə göstərmir,
 * /login-ə yönləndirir. Uğurlu /me cavabında authUser yenilənir.
 */
export function AuthVerifier({ children }) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = localStorage.getItem('authToken');
      if (!token) {
        navigate('/login', { replace: true });
        return;
      }
      try {
        const user = await fetchMe();
        if (cancelled) return;
        if (user?.phoneVerified === false) {
          localStorage.removeItem('authToken');
          localStorage.removeItem('authUser');
          navigate('/login', { replace: true });
          return;
        }
        if (user) {
          localStorage.setItem('authUser', JSON.stringify(user));
        }
      } catch {
        if (cancelled) return;
        if (!localStorage.getItem('authToken')) {
          navigate('/login', { replace: true });
          return;
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Hesab və telefon təsdiqi yoxlanılır…
      </div>
    );
  }

  return children;
}
