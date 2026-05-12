import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Pencil, User, Car, Calendar, Loader2, FileText, Clock } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Order } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const STATUS_STYLES: Record<string, string> = {
  neu: 'bg-slate-100 text-slate-700',
  angenommen: 'bg-blue-100 text-blue-700',
  diagnose: 'bg-purple-100 text-purple-700',
  in_bearbeitung: 'bg-amber-100 text-amber-700',
  wartend_auf_teile: 'bg-orange-100 text-orange-700',
  qualitaetskontrolle: 'bg-cyan-100 text-cyan-700',
  fertig: 'bg-emerald-100 text-emerald-700',
  abholbereit: 'bg-green-100 text-green-700',
  abgeholt: 'bg-gray-100 text-gray-600',
  storniert: 'bg-red-100 text-red-700',
};

const STATUS_LABELS: Record<string, string> = {
  neu: 'Neu', angenommen: 'Angenommen', diagnose: 'Diagnose',
  in_bearbeitung: 'In Bearbeitung', wartend_auf_teile: 'Wartend auf Teile',
  qualitaetskontrolle: 'Qualitätskontrolle', fertig: 'Fertig',
  abholbereit: 'Abholbereit', abgeholt: 'Abgeholt', storniert: 'Storniert',
};

const PRIORITY_STYLES: Record<string, string> = {
  niedrig: 'bg-slate-100 text-slate-700', normal: 'bg-blue-100 text-blue-700',
  hoch: 'bg-orange-100 text-orange-700', dringend: 'bg-red-100 text-red-700',
};

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev_hu_au: 'TÜV / HU+AU',
  reifenwechsel: 'Reifenwechsel', lackierung: 'Lackierung', unfall: 'Unfall', sonstiges: 'Sonstiges',
};

function fmt(n: number) { return n.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €'; }
function fmtDate(s?: string | null) { if (!s) return '—'; return new Date(s).toLocaleDateString('de-DE'); }

export default function OrderDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const canEdit = hasPermission(user?.permissions, 'auftraege', 'bearbeiten');

  useEffect(() => {
    api.get(`/orders/${id}`)
      .then((res) => setOrder(res.data.data ?? res.data))
      .catch(() => toast.error('Auftrag konnte nicht geladen werden.'))
      .finally(() => setLoading(false));
  }, [id]);

  const updateStatus = async (status: string) => {
    try {
      await api.put(`/orders/${id}/status`, { status });
      setOrder((o) => o ? { ...o, status: status as Order['status'] } : o);
      toast.success('Status aktualisiert.');
    } catch { toast.error('Fehler beim Aktualisieren.'); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!order) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/auftraege')}><ArrowLeft className="h-4 w-4" /></Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{order.order_number}</h1>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_STYLES[order.status] ?? ''}`}>{STATUS_LABELS[order.status] ?? order.status}</span>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${PRIORITY_STYLES[order.priority] ?? ''}`}>{order.priority}</span>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">{order.title}</p>
          </div>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to={`/auftraege/${id}/bearbeiten`}><Pencil className="mr-2 h-4 w-4" />Bearbeiten</Link>
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><User className="h-4 w-4" />Kunde</CardTitle></CardHeader>
          <CardContent>
            {order.customer ? (
              <Link to={`/kunden/${order.customer.id}`} className="font-medium hover:underline text-primary">
                {order.customer.first_name} {order.customer.last_name}
              </Link>
            ) : <span className="text-muted-foreground">—</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Car className="h-4 w-4" />Fahrzeug</CardTitle></CardHeader>
          <CardContent>
            {order.vehicle ? (
              <Link to={`/fahrzeuge/${order.vehicle.id}`} className="font-medium hover:underline text-primary">
                {order.vehicle.license_plate} – {order.vehicle.brand} {order.vehicle.model}
              </Link>
            ) : <span className="text-muted-foreground">—</span>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Calendar className="h-4 w-4" />Termine</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <div>Erstellt: {fmtDate(order.created_at)}</div>
            {order.estimated_completion_date && <div>Fertigstellung: {fmtDate(order.estimated_completion_date)}</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><FileText className="h-4 w-4" />Details</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Typ</span><span>{TYPE_LABELS[order.type] ?? order.type}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Zuständig</span><span>{order.assigned_mechanic?.name ?? '—'}</span></div>
            {order.description && <div className="text-sm"><div className="text-muted-foreground mb-1">Beschreibung</div><p className="text-sm">{order.description}</p></div>}
            {order.internal_notes && <div className="text-sm"><div className="text-muted-foreground mb-1">Interne Notizen</div><p className="text-sm">{order.internal_notes}</p></div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" />Kosten</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Arbeitskosten</span><span>{fmt(order.total_labor)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-muted-foreground">Teilekosten</span><span>{fmt(order.total_parts)}</span></div>
            <div className="flex justify-between font-semibold pt-2 border-t"><span>Gesamt (netto)</span><span>{fmt(order.total_net)}</span></div>
            <div className="flex justify-between font-bold text-lg"><span>Gesamt (brutto)</span><span>{fmt(order.total_gross)}</span></div>
          </CardContent>
        </Card>
      </div>

      {canEdit && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Status ändern</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {Object.entries(STATUS_LABELS).map(([s, l]) => (
                <Button key={s} size="sm" variant={order.status === s ? 'default' : 'outline'} onClick={() => updateStatus(s)}>{l}</Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
