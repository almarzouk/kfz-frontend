import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, Eye, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Subscription, SubscriptionStatus } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-100 text-emerald-700',
  paused: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-gray-100 text-gray-500',
  expired: 'bg-red-100 text-red-600',
};
const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Aktiv', paused: 'Pausiert', cancelled: 'Gekündigt', expired: 'Abgelaufen',
};

function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }
function fmt(n: number) { return (n ?? 0).toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €'; }

export default function SubscriptionListPage() {
  const { user } = useAuthStore();
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('alle');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const canCreate = hasPermission(user?.permissions, 'abonnements', 'erstellen');

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, per_page: 15 };
      if (search) params.search = search;
      if (statusFilter !== 'alle') params.status = statusFilter;
      const res = await api.get('/subscriptions', { params });
      setSubs(res.data.data ?? []);
      setLastPage(res.data.meta?.last_page ?? 1);
      setTotal(res.data.meta?.total ?? 0);
    } catch { toast.error('Fehler beim Laden.'); }
    finally { setLoading(false); }
  }, [page, search, statusFilter]);

  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">Abonnements</h1><p className="text-sm text-muted-foreground">{total} Abonnements gesamt</p></div>
        {canCreate && (<Button asChild><Link to="/abonnements/neu"><Plus className="mr-2 h-4 w-4" />Neues Abonnement</Link></Button>)}
      </div>
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-3 mb-4 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Nummer, Kunde…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="alle">Alle Status</SelectItem>
                {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {loading ? (<div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>)
            : subs.length === 0 ? (<div className="text-center py-12 text-muted-foreground">Keine Abonnements.</div>)
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nummer</TableHead>
                    <TableHead>Kunde</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Beginn</TableHead>
                    <TableHead>Nächste Abrechnung</TableHead>
                    <TableHead className="text-right">Aktionen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subs.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.subscription_number}</TableCell>
                      <TableCell>{s.customer ? `${s.customer.first_name} ${s.customer.last_name}` : '—'}</TableCell>
                      <TableCell>{s.plan?.name ?? '—'}</TableCell>
                      <TableCell><span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[s.status]}`}>{STATUS_LABELS[s.status]}</span></TableCell>
                      <TableCell>{fmtDate(s.start_date)}</TableCell>
                      <TableCell>{fmtDate(s.next_billing_date)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" asChild><Link to={`/abonnements/${s.id}`}><Eye className="h-4 w-4" /></Link></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          {lastPage > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Zurück</Button>
              <span className="text-sm text-muted-foreground flex items-center">Seite {page} / {lastPage}</span>
              <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Weiter</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
