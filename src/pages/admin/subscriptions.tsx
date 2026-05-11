import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  CreditCard, Search, RefreshCw, ChevronLeft, ChevronRight,
  Play, AlertTriangle, CheckCircle2, Clock, ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';

interface Sub {
  id: number;
  tenant_id: number;
  status: 'active' | 'trial' | 'cancelled' | 'past_due';
  billing_cycle: 'monthly' | 'yearly';
  price: number;
  starts_at: string;
  ends_at: string | null;
  trial_ends_at: string | null;
  tenant?: { id: number; name: string; email: string; status: string };
  saas_plan?: { id: number; label: string; name: string };
}

const STATUS_STYLES: Record<string, string> = {
  active:    'bg-emerald-100 text-emerald-700 border-emerald-200',
  trial:     'bg-amber-100 text-amber-700 border-amber-200',
  cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
  past_due:  'bg-red-100 text-red-700 border-red-200',
};

const STATUS_ICONS: Record<string, React.ElementType> = {
  active:    CheckCircle2,
  trial:     Clock,
  cancelled: AlertTriangle,
  past_due:  AlertTriangle,
};

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: '2-digit' }) : '—';

export default function AdminSubscriptionsPage() {
  const [subs, setSubs] = useState<Sub[]>([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<Sub | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback((page = 1) => {
    setLoading(true);
    const params: Record<string, string> = { page: String(page) };
    if (search) params.search = search;
    if (status) params.status = status;
    api.get('/super-admin/subscriptions', { params: params as Record<string, string> })
      .then(r => {
        setSubs(r.data.data ?? []);
        setMeta({ current_page: r.data.current_page, last_page: r.data.last_page, total: r.data.total });
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [search, status]);

  useEffect(() => { load(); }, [load]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.put(`/super-admin/subscriptions/${cancelTarget.id}/cancel`);
      toast.success(`Abonnement von "${cancelTarget.tenant?.name}" wurde gekündigt.`);
      setCancelTarget(null);
      load();
    } catch {
      toast.error('Fehler beim Kündigen.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="p-6 space-y-6">

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-700 p-6 text-white shadow-xl">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <CreditCard className="h-4 w-4 text-white/70" />
              <span className="text-xs text-white/70">Abonnement-Verwaltung</span>
            </div>
            <h1 className="text-2xl font-black">Abonnements</h1>
            <p className="text-sm text-white/60 mt-0.5">Alle Tenant-Abonnements verwalten und kündigen</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => load()}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Workshop suchen..." className="pl-9" value={search}
            onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={status || '_all'} onValueChange={v => v && setStatus(v === '_all' ? '' : v)}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">Alle Status</SelectItem>
            <SelectItem value="active">Aktiv</SelectItem>
            <SelectItem value="trial">Trial</SelectItem>
            <SelectItem value="cancelled">Gekündigt</SelectItem>
            <SelectItem value="past_due">Überfällig</SelectItem>
          </SelectContent>
        </Select>
        <Badge variant="outline" className="self-center px-3 py-1.5 text-xs">
          {meta.total} Abonnements
        </Badge>
      </div>

      {/* Table */}
      <Card className="border-border/50 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/40">
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Workshop</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Plan</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Status</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Preis</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Zyklus</th>
                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Läuft ab</th>
                <th className="text-right px-4 py-3 font-medium text-muted-foreground">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
                    Laden...
                  </td>
                </tr>
              ) : subs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    Keine Abonnements gefunden.
                  </td>
                </tr>
              ) : subs.map((s) => {
                const StatusIcon = STATUS_ICONS[s.status] ?? Play;
                    const mrr = s.billing_cycle === 'yearly' ? Number(s.price) / 12 : Number(s.price);
                return (
                  <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <Link to={`/admin/tenants/${s.tenant_id}`}
                        className="flex items-center gap-2 group text-sm font-medium hover:text-primary transition-colors">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                          {(s.tenant?.name ?? '?').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="group-hover:text-primary">{s.tenant?.name ?? '—'}</p>
                          <p className="text-xs text-muted-foreground font-normal">{s.tenant?.email}</p>
                        </div>
                        <ExternalLink className="h-3 w-3 text-muted-foreground/40 group-hover:text-primary ml-0.5 shrink-0" />
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary" className="font-medium">{s.saas_plan?.label ?? '—'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[s.status] ?? STATUS_STYLES.cancelled}`}>
                        <StatusIcon className="h-3 w-3" />
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      €{Number(s.price).toLocaleString('de-DE')}
                      <span className="text-xs text-muted-foreground font-normal ml-0.5">
                        /{s.billing_cycle === 'yearly' ? 'yr' : 'mo'}
                      </span>
                      <p className="text-xs text-emerald-600 font-normal">€{mrr.toFixed(2)}/mo</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground capitalize">
                      {s.billing_cycle === 'yearly' ? 'Jährlich' : 'Monatlich'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {fmtDate(s.ends_at)}
                      {s.trial_ends_at && s.status === 'trial' && (
                        <p className="text-xs text-amber-600">Trial: {fmtDate(s.trial_ends_at)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button size="sm" variant="outline" asChild className="h-7 text-xs">
                          <Link to={`/admin/tenants/${s.tenant_id}`}>Detail</Link>
                        </Button>
                        {s.status !== 'cancelled' && (
                          <Button size="sm" variant="destructive" className="h-7 text-xs"
                            onClick={() => setCancelTarget(s)}>
                            Kündigen
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Pagination */}
      {meta.last_page > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Seite {meta.current_page} von {meta.last_page}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={meta.current_page <= 1}
              onClick={() => load(meta.current_page - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" disabled={meta.current_page >= meta.last_page}
              onClick={() => load(meta.current_page + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Cancel Dialog */}
      <Dialog open={!!cancelTarget} onOpenChange={() => setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abonnement kündigen</DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground space-y-2">
            <p>Abonnement von <strong>{cancelTarget?.tenant?.name}</strong> kündigen?</p>
            <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-700 text-xs">
              <AlertTriangle className="h-3.5 w-3.5 inline mr-1.5" />
              Der Tenant wird automatisch gesperrt. Diese Aktion kann durch das Zuweisen eines neuen Plans rückgängig gemacht werden.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>Abbrechen</Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelling}>
              {cancelling ? 'Kündige...' : 'Kündigen bestätigen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
