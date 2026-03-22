import { useCallback, useEffect, useState } from 'react';
import { fetchExpiringSubscriptions, fetchSubscriptions } from '../services/api';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { Spinner } from '../components/Spinner';
import { Card } from '../components/Card';
import { WhatsAppQrPanel } from '../components/WhatsAppQrPanel';
import { formatDate } from '../utils/format';
import { Badge } from '../components/Badge';

const POLL_MS = 60000;

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeCount, setActiveCount] = useState(0);
  const [expiring, setExpiring] = useState([]);
  const [expiringTotal, setExpiringTotal] = useState(0);

  const load = useCallback(async () => {
    setError('');
    try {
      const [all, soon] = await Promise.all([fetchSubscriptions(), fetchExpiringSubscriptions(3)]);
      const active = all.filter((s) => s.status === 'active').length;
      setActiveCount(active);
      setExpiring(soon);
      setExpiringTotal(soon.length);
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
    const id = setInterval(() => load(), POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const handleRefresh = () => {
    setRefreshing(true);
    load();
  };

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
        title="Dashboard"
        subtitle="Abunəlik ümumi görünüşü (hər dəqiqə avtomatik yenilənir)"
        onRefresh={handleRefresh}
        refreshing={refreshing}
      />

      <div className="mb-8">
        <WhatsAppQrPanel />
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <StatCard label="Aktiv abunəlik" value={activeCount} hint="status = active" icon="📊" />
        <StatCard
          label="Bitmək üzrə (3 gün)"
          value={expiringTotal}
          hint="Növbəti 3 gün ərzində bitənlər"
          icon="⏳"
        />
      </div>

      <Card title="Tezliklə bitəcək abunəliklər">
        {expiring.length === 0 ? (
          <p className="text-sm text-slate-500">Növbəti 3 gün üçün qeyd yoxdur.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="pb-2 pr-4 font-medium">İstifadəçi</th>
                  <th className="pb-2 pr-4 font-medium">Telefon</th>
                  <th className="pb-2 pr-4 font-medium">Bitmə tarixi</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {expiring.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4 font-mono text-xs">{row.userId}</td>
                    <td className="py-3 pr-4">{row.phone}</td>
                    <td className="py-3 pr-4 text-slate-600">{formatDate(row.endDate)}</td>
                    <td className="py-3">
                      <Badge variant={row.status}>{row.status}</Badge>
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
