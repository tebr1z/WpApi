export function EmptyState({ message = 'Məlumat yoxdur' }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}
