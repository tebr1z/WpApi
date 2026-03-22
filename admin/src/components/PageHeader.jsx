import { Button } from './Button';

export function PageHeader({ title, subtitle, onRefresh, refreshing }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {onRefresh && (
        <Button variant="secondary" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? 'Yenilənir…' : 'Yenilə'}
        </Button>
      )}
    </div>
  );
}
