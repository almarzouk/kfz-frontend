import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  Gauge,
  Calendar,
  Fuel,
  Loader2,
  Zap,
  User,
  Wrench,
  CheckCircle2,
  Circle,
  XCircle,
  ClipboardList,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Vehicle } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const ENGINE_LABELS: Record<string, string> = {
  benzin: 'Benzin', diesel: 'Diesel', elektro: 'Elektro', hybrid: 'Hybrid', gas: 'Gas',
};

const ORDER_TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev_hu_au: 'TÜV / HU+AU',
  reifenwechsel: 'Reifenwechsel', lackierung: 'Lackierung', unfall: 'Unfallschaden', sonstiges: 'Sonstiges',
};

const ORDER_TYPE_COLORS: Record<string, string> = {
  inspektion: 'bg-blue-100 text-blue-700', reparatur: 'bg-orange-100 text-orange-700',
  tuev_hu_au: 'bg-purple-100 text-purple-700', reifenwechsel: 'bg-cyan-100 text-cyan-700',
  lackierung: 'bg-pink-100 text-pink-700', unfall: 'bg-red-100 text-red-700',
  sonstiges: 'bg-slate-100 text-slate-700',
};

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  neu:               { label: 'Neu',               color: 'text-slate-600',   bg: 'bg-slate-100' },
  angenommen:        { label: 'Angenommen',        color: 'text-blue-600',    bg: 'bg-blue-100' },
  in_bearbeitung:    { label: 'In Bearbeitung',    color: 'text-orange-600',  bg: 'bg-orange-100' },
  wartend_auf_teile: { label: 'Wartend auf Teile', color: 'text-amber-600',   bg: 'bg-amber-100' },
  fertig:            { label: 'Fertig',            color: 'text-emerald-600', bg: 'bg-emerald-100' },
  abgeholt:          { label: 'Abgeholt',          color: 'text-teal-600',    bg: 'bg-teal-100' },
  storniert:         { label: 'Storniert',         color: 'text-red-600',     bg: 'bg-red-100' },
};

interface ServiceOrder {
  id: number;
  order_number: string;
  title: string;
  type: string;
  status: string;
  created_at: string;
  actual_completion_date?: string;
  total_amount?: number;
}

export default function VehicleDetailPage() {
  const { user } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [serviceHistory, setServiceHistory] = useState<ServiceOrder[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const canEdit = hasPermission(user?.permissions, 'fahrzeuge', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'fahrzeuge', 'loeschen');

  useEffect(() => {
    api.get(`/vehicles/${id}`)
      .then((res) => {
        const v = res.data.vehicle?.data ?? res.data.vehicle ?? res.data.data;
        setVehicle(v);
      })
      .catch(() => toast.error('Fahrzeug konnte nicht geladen werden.'))
      .finally(() => setLoading(false));

    setHistoryLoading(true);
    api.get('/orders', { params: { vehicle_id: id, sort_by: 'created_at', sort_dir: 'desc', per_page: 50 } })
      .then((res) => {
        const items = res.data?.data ?? [];
        setServiceHistory(items);
      })
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!canDelete) return;
    if (!confirm('Möchten Sie dieses Fahrzeug wirklich löschen?')) return;
    try {
      await api.delete(`/vehicles/${id}`);
      toast.success('Fahrzeug gelöscht.');
      navigate('/fahrzeuge');
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!vehicle) return null;

  const infoItems = [
    { label: 'Kennzeichen', value: vehicle.license_plate, bold: true },
    { label: 'FIN / VIN', value: vehicle.vin || '–' },
    { label: 'Marke', value: vehicle.brand },
    { label: 'Modell', value: vehicle.model },
    { label: 'Baujahr', value: vehicle.year || '–' },
    { label: 'Farbe', value: vehicle.color || '–' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/fahrzeuge')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {vehicle.brand} {vehicle.model}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {vehicle.license_plate}
              {vehicle.year ? ` · ${vehicle.year}` : ''}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={`/fahrzeuge/${id}/zeitachse`}>
              <Clock className="mr-2 h-4 w-4" />
              Zeitachse
            </Link>
          </Button>
          {canEdit && (
            <Button variant="outline" asChild>
              <Link to={`/fahrzeuge/${id}/bearbeiten`}>
                <Pencil className="mr-2 h-4 w-4" />
                Bearbeiten
              </Link>
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              Löschen
            </Button>
          )}
        </div>
      </div>

      {/* Info Karten */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="rounded-lg bg-blue-500/10 p-2.5">
              <Gauge className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Kilometerstand</p>
              <p className="text-lg font-bold">
                {vehicle.mileage ? `${vehicle.mileage.toLocaleString('de-DE')} km` : '–'}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="rounded-lg bg-emerald-500/10 p-2.5">
              <Fuel className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Motorart</p>
              <p className="text-lg font-bold">{ENGINE_LABELS[vehicle.engine_type] ?? vehicle.engine_type}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="rounded-lg bg-orange-500/10 p-2.5">
              <Zap className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Leistung</p>
              <p className="text-lg font-bold">
                {vehicle.power_hp ? `${vehicle.power_hp} PS` : '–'}
                {vehicle.power_kw ? ` / ${vehicle.power_kw} kW` : ''}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 pt-6">
            <div className="rounded-lg bg-red-500/10 p-2.5">
              <Calendar className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">TÜV / HU</p>
              <p className="text-lg font-bold">{vehicle.tuev_date || '–'}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Fahrzeugdaten */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Fahrzeugdaten</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              {infoItems.map((item) => (
                <div key={item.label} className="flex justify-between text-sm">
                  <dt className="text-muted-foreground">{item.label}</dt>
                  <dd className={item.bold ? 'font-bold' : 'font-medium'}>{item.value}</dd>
                </div>
              ))}
              {vehicle.engine_displacement && (
                <div className="flex justify-between text-sm">
                  <dt className="text-muted-foreground">Hubraum</dt>
                  <dd className="font-medium">{vehicle.engine_displacement} ccm</dd>
                </div>
              )}
              {vehicle.first_registration && (
                <div className="flex justify-between text-sm">
                  <dt className="text-muted-foreground">Erstzulassung</dt>
                  <dd className="font-medium">{vehicle.first_registration}</dd>
                </div>
              )}
              {vehicle.au_date && (
                <div className="flex justify-between text-sm">
                  <dt className="text-muted-foreground">AU-Datum</dt>
                  <dd className="font-medium">{vehicle.au_date}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {/* Besitzer */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-4 w-4" />
              Besitzer
            </CardTitle>
          </CardHeader>
          <CardContent>
            {vehicle.customer ? (
              <Link
                to={`/kunden/${vehicle.customer.id}`}
                className="flex items-center gap-3 rounded-lg border p-4 hover:bg-accent transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {vehicle.customer.first_name?.charAt(0)}{vehicle.customer.last_name?.charAt(0)}
                </div>
                <div>
                  <p className="font-medium">{vehicle.customer.first_name} {vehicle.customer.last_name}</p>
                  <p className="text-sm text-muted-foreground">{vehicle.customer.customer_number}</p>
                </div>
              </Link>
            ) : (
              <p className="text-muted-foreground">Kein Besitzer zugeordnet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {vehicle.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Notizen</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{vehicle.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Wartungshistorie Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-4 w-4" />
            Wartungshistorie
            {serviceHistory.length > 0 && (
              <span className="ml-auto text-xs font-normal text-muted-foreground">{serviceHistory.length} Aufträge</span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <VehicleServiceTimeline orders={serviceHistory} loading={historyLoading} />
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Service Timeline ─────────────────────────────────────────────────────────
function VehicleServiceTimeline({ orders, loading }: { orders: ServiceOrder[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
        <Loader2 className="h-4 w-4 animate-spin" /> Lade Wartungshistorie...
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <Wrench className="h-8 w-8 text-muted-foreground/40 mb-2" />
        <p className="text-sm text-muted-foreground">Noch keine Aufträge für dieses Fahrzeug.</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-3.5 top-0 bottom-0 w-px bg-border" />
      <div className="space-y-4">
        {orders.map((order, i) => {
          const statusMeta = STATUS_MAP[order.status];
          const isFirst = i === 0;
          const isDone = order.status === 'fertig' || order.status === 'abgeholt';
          const isCancelled = order.status === 'storniert';
          return (
            <Link
              key={order.id}
              to={`/auftraege/${order.id}`}
              className="flex gap-4 relative group"
            >
              <div className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 z-10 border-2 transition-all group-hover:scale-110 ${
                isDone ? 'bg-emerald-500 border-emerald-500 text-white' :
                isCancelled ? 'bg-red-100 border-red-400 text-red-600' :
                isFirst ? `${statusMeta?.bg ?? 'bg-muted'} border-current ${statusMeta?.color ?? ''}` :
                'bg-background border-border text-muted-foreground'
              }`}>
                {isDone
                  ? <CheckCircle2 className="h-3.5 w-3.5" />
                  : isCancelled
                  ? <XCircle className="h-3.5 w-3.5" />
                  : <Circle className={`h-2.5 w-2.5 fill-current ${isFirst ? statusMeta?.color : 'text-muted-foreground/40'}`} />
                }
              </div>
              <div className="flex-1 rounded-xl border bg-card px-4 py-3 mb-1 group-hover:shadow-sm group-hover:border-primary/30 transition-all">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ORDER_TYPE_COLORS[order.type] ?? 'bg-muted text-muted-foreground'}`}>
                      {ORDER_TYPE_LABELS[order.type] ?? order.type}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusMeta?.bg ?? 'bg-muted'} ${statusMeta?.color ?? ''}`}>
                      {statusMeta?.label ?? order.status}
                    </span>
                  </div>
                  {order.total_amount != null && (
                    <span className="text-xs font-semibold text-foreground shrink-0">
                      {Number(order.total_amount).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium mt-1 text-foreground group-hover:text-primary transition-colors">{order.title}</p>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                  <span>{order.order_number}</span>
                  <span>·</span>
                  <span>{new Date(order.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                  {order.actual_completion_date && (
                    <><span>→</span><span className="text-emerald-600">{new Date(order.actual_completion_date).toLocaleDateString('de-DE')}</span></>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
