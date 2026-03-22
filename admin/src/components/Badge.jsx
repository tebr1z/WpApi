const styles = {
  active: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-rose-100 text-rose-800',
  sent: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-800',
  manual: 'bg-blue-100 text-blue-800',
  auto: 'bg-amber-100 text-amber-800',
  scheduled: 'bg-violet-100 text-violet-800',
  pending: 'bg-amber-100 text-amber-900'
};

export function Badge({ children, variant = 'active' }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[variant] || styles.active}`}>
      {children}
    </span>
  );
}
