import { Badge } from './Badge';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { formatDate } from '../utils/format';

export function ScheduledMessagesTable({ items, loading, onDelete, deletingId }) {
  if (loading && (!items || items.length === 0)) {
    return <p className="text-sm text-slate-500">Yüklənir…</p>;
  }
  if (!items || items.length === 0) {
    return <EmptyState message="Planlaşdırılmış mesaj yoxdur" />;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-slate-500">
            <th className="pb-2 pr-3 font-medium">Telefon</th>
            <th className="pb-2 pr-3 font-medium">Mesaj</th>
            <th className="pb-2 pr-3 font-medium">Göndərilmə vaxtı</th>
            <th className="pb-2 pr-3 font-medium">Status</th>
            <th className="pb-2 pr-3 font-medium">Yaradılıb</th>
            {onDelete ? <th className="pb-2 font-medium w-24">Əməliyyat</th> : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {items.map((row) => (
            <tr key={row.id}>
              <td className="max-w-[100px] py-3 pr-3 align-top font-mono text-xs">{row.phone}</td>
              <td className="max-w-md py-3 pr-3 align-top text-slate-700">
                <span className="line-clamp-3">{row.message}</span>
              </td>
              <td className="whitespace-nowrap py-3 pr-3 align-top text-slate-600">{formatDate(row.sendDate)}</td>
              <td className="py-3 pr-3 align-top">
                <Badge variant={row.status === 'pending' ? 'pending' : 'sent'}>
                  {row.status === 'pending' ? 'Gözləyir' : 'Göndərilib'}
                </Badge>
              </td>
              <td className="whitespace-nowrap py-3 align-top text-slate-500">{formatDate(row.createdAt)}</td>
              {onDelete ? (
                <td className="py-3 align-top">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!px-2 !py-1 text-xs text-red-700 border-red-200 hover:bg-red-50"
                    disabled={deletingId === row.id}
                    onClick={() => onDelete(row)}
                  >
                    {deletingId === row.id ? '…' : 'Sil'}
                  </Button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
