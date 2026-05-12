import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Pencil, Loader2, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Subscription, SubscriptionStatus } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-100 text-emerald-700', paused: 'bg-amber-100 text-amber-700',
  cancelled: 'bg-gray-100 text-gray-500', expired: 'bg-red-100 text-red-600',
};
const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Aktiv', paused: 'Pausiert', cancelled: 'Gekündigt', expired: 'Abgelaufen',
};

function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function SubscriptionDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [recording, setRecording] = useState(false);
  const canEdit = hasPermission(user?.permissions, 'abonnements', 'bearbeiten');

  const load = () => {
    api.get(`/subscriptions/${id}`)
      .then((res) => setSub(res.data.data ?? res.data))
      .catch(() => toast.error('Abonnement konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const recordUsage = async () => {
    setRecording(true);
    try {
      await api.post(`/subscriptions/${id}/usage`, {});
      toast.success('Nutzung erfasst.');
      load();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setRecording(false); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!sub) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/abonnements')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{sub.subscription_number}</h1>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[sub.status]}`}>{STATUS_LABELS[sub.status]}</span>
            </div>
            <p className="text-sm text-muted-foreground">{sub.plan?.name}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && sub.status === 'active' && (
            <Button onClick={recordUsage} disabled={recording}>
              {recording ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}Nutzung erfassen
            </Button>
          )}
          {canEdit && (<Button variant="outline" asChild><Link to={`/abonnements/${id}/bearbeiten`}><Pencil className="mr-2 h-4 w-4" />Bearbeiten</Link></Button>)}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Kunde</CardTitle></CardHeader>
          <CardContent>{sub.customer ? <Link to={`/kunden/${sub.customer.id}`} className="hover:underline text-primary font-medium">{sub.customer.first_name} {sub.customer.last_name}</Link> : '—'}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Beginn</CardTitle></CardHeader>
          <CardContent>{fmtDate(sub.start_date)}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Nächste Abrechnung</CardTitle></CardHeader>
          <CardContent>{fmtDate(sub.next_billing_date)}</CardContent>
        </Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Nutzungen (Periode)</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{sub.uses_this_interval} / {sub.plan?.max_uses_per_interval ?? '∞'}</CardContent>
        </Card>
        {sub.vehicle && (
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Fahrzeug</CardTitle></CardHeader>
            <CardContent><Link to={`/fahrzeuge/${sub.vehicle.id}`} className="hover:underline text-primary">{sub.vehicle.license_plate} – {sub.vehicle.brand} {sub.vehicle.model}</Link></CardContent>
          </Card>
        )}
      </div>

      {sub.usages && sub.usages.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Nutzungshistorie</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Datum</TableHead><TableHead>Serviceart</TableHead><TableHead>Erfasst von</TableHead><TableHead>Notizen</TableHead></TableRow></TableHeader>
              <TableBody>
                {sub.usages.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>{fmtDate(u.used_at)}</TableCell>
                    <TableCell>{u.service_type ?? '—'}</TableCell>
                    <TableCell>{u.recorder?.name ?? '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{u.notes ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {sub.notes && (
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Notizen</CardTitle></CardHeader>
          <CardContent className="text-sm whitespace-pre-wrap">{sub.notes}</CardContent>
        </Card>
      )}
    </div>
  );
}
