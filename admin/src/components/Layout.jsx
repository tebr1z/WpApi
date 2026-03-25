import { NavLink, Outlet } from 'react-router-dom';

const baseNav = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/subscriptions', label: 'Abunəliklər' },
  { to: '/messages', label: 'Mesaj göndər' },
  { to: '/logs', label: 'Mesaj logları' },
  { to: '/mail-settings', label: 'Mail settings' }
];

const adminNav = [{ to: '/admin', label: 'Admin paneli' }];

export function Layout() {
  const user = JSON.parse(localStorage.getItem('authUser') || 'null');
  const nav = user?.role === 'admin' ? [...baseNav, ...adminNav] : baseNav;
  const logout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    window.location.href = '/login';
  };
  return (
    <div className="min-h-screen flex">
      <aside className="w-56 shrink-0 border-r border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-6">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-lg text-white">W</span>
            <div>
              <p className="font-semibold text-slate-900">Admin</p>
              <p className="text-xs text-slate-500">WhatsApp</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{user?.email || ''}</span>
            {user?.role === 'admin' ? (
              <span className="rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-900">admin</span>
            ) : null}
          </div>
        </div>
        <nav className="p-3 space-y-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3">
          <button
            type="button"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onClick={logout}
          >
            Çıxış
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-6 lg:p-10">
        <Outlet />
      </main>
    </div>
  );
}
