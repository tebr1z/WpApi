import { useCallback, useEffect, useState } from 'react';
import { fetchMessageLogs } from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Spinner } from '../components/Spinner';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDate } from '../utils/format';

export default function Logs() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetchMessageLogs({ limit: 200, offset: 0 });
      setItems(res.items || []);
      setTotal(res.total ?? 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(load, 45000);
    return () => clearInterval(id);
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner className="h-10 w-10" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Mesaj logları"
        subtitle={`Ümumi: ${total} qeyd (45 saniyədə bir yenilənir)`}
        onRefresh={() => {
          setRefreshing(true);
          load();
        }}
        refreshing={refreshing}
      />

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <Card>
        {items.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="pb-2 pr-3 font-medium">Telefon</th>
                  <th className="pb-2 pr-3 font-medium">Mesaj</th>
                  <th className="pb-2 pr-3 font-medium">Status</th>
                  <th className="pb-2 pr-3 font-medium">Göndərilmə</th>
                  <th className="pb-2 font-medium">Növ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {items.map((row) => (
                  <tr key={row.id}>
                    <td className="max-w-[120px] py-3 pr-3 align-top font-mono text-xs">{row.phone}</td>
                    <td className="max-w-md py-3 pr-3 align-top text-slate-700">
                      <span className="line-clamp-3">{row.message}</span>
                    </td>
                    <td className="py-3 pr-3 align-top">
                      <Badge variant={row.status}>{row.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 align-top text-slate-600">{formatDate(row.sentAt)}</td>
                    <td className="py-3 align-top">
                      <Badge variant={row.type}>{row.type}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
