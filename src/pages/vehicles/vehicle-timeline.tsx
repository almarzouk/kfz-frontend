import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ArrowLeft, Loader2, Clipboard, Image, Gauge, FileText,
  ExternalLink, Receipt, Car, Euro, AlertTriangle,
} from 'lucide-react';
import api from '@/lib/api';
import { cn } from '@/lib/utils';

interface TimelineEvent {
  date: string;
  type: string;
  icon: string;
  title: string;
  detail: string | null;
  color: string;
  order_id?: number;
  order_number?: string;
  order_type?: string;
  invoice_id?: number;
  invoice_number?: string;
  invoice_status?: string;
  url?: string;
  is_image?: boolean;
  changed_by?: string;
  status?: string;
}

interface VehicleInfo {
  id: number;
  brand: string;
  model: string;
  license_plate: string;
  year: number | null;
  vin?: string;
  customer?: { id: number; first_name: string; last_name: string; company_name?: string | null };
}

interface TimelineStats {
  orders_count: number;
  images_count: number;
  mileage_count: number;
  invoices_count: number;
  total_invoiced: number;
  latest_mileage: number | null;
}

const COLOR_MAP: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  blue:   { bg: 'bg-blue-50',    border: 'border-blue-200',    text: 'text-blue-800',    dot: 'bg-blue-500' },
  gray:   { bg: 'bg-slate-50',   border: 'border-slate-200',   text: 'text-slate-700',   dot: 'bg-slate-400' },
  purple: { bg: 'bg-purple-50',  border: 'border-purple-200',  text: 'text-purple-800',  dot: 'bg-purple-500' },
  amber:  { bg: 'bg-amber-50',   border: 'border-amber-200',   text: 'text-amber-800',   dot: 'bg-amber-500' },
  green:  { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', dot: 'bg-emerald-500' },
};

const ICON_MAP: Record<string, React.ElementType> = {
  clipboard: Clipboard,
  badge:     AlertTriangle,
  photo:     Image,
  document:  FileText,
  gauge:     Gauge,
  receipt:   Receipt,
};

const INVOICE_STATUS_LABELS: Record<string, string> = {
  entwurf: 'Entwurf', versendet: 'Versendet', teilbezahlt: 'Teilbez.',
  bezahlt: 'Bezahlt', storniert: 'Storniert', ueberfaellig: 'Überfällig',
};

const INVOICE_STATUS_COLORS: Record<string, string> = {
  bezahlt: 'bg-emerald-100 text-emerald-700',
  versendet: 'bg-blue-100 text-blue-700',
  teilbezahlt: 'bg-amber-100 text-amber-700',
  ueberfaellig: 'bg-red-100 text-red-700',
  entwurf: 'bg-slate-100 text-slate-600',
  storniert: 'bg-slate-100 text-slate-500',
};

const TYPE_FILTERS = [
  { key: 'all',          label: 'Alle' },
  { key: 'order_created', label: 'Aufträge' },
  { key: 'status_change', label: 'Status' },
  { key: 'invoice',       label: 'Rechnungen' },
  { key: 'attachment',    label: 'Anhänge' },
  { key: 'mileage',       label: 'Km-Stand' },
];

function fmtMoney(n: number) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 2 }) + ' €';
}

export default function VehicleTimelinePage() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [vehicle, setVehicle]   = useState<VehicleInfo | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [stats, setStats]       = useState<TimelineStats>({
    orders_count: 0, images_count: 0, mileage_count: 0,
    invoices_count: 0, total_invoiced: 0, latest_mileage: null,
  });
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('all');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.get(`/vehicles/${id}/timeline`)
      .then(res => {
        setVehicle(res.data.vehicle?.data ?? res.data.vehicle);
        setTimeline(res.data.timeline ?? []);
        setStats({
          orders_count:   res.data.orders_count   ?? 0,
          images_count:   res.data.images_count   ?? 0,
          mileage_count:  res.data.mileage_count  ?? 0,
          invoices_count: res.data.invoices_count ?? 0,
          total_invoiced: res.data.total_invoiced ?? 0,
          latest_mileage: res.data.latest_mileage ?? null,
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  const filtered = filter === 'all' ? timeline : timeline.filter(e => e.type === filter);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/fahrzeuge/${id}`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Fahrzeug'} – Historie
            </h1>
            {vehicle && (
              <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">
                <span className="font-mono">{vehicle.license_plate}</span>
                {vehicle.year && <span>· {vehicle.year}</span>}
                {vehicle.customer && (
                  <Link to={`/kunden/${vehicle.customer.id}`} className="hover:underline flex items-center gap-1">
                    · {vehicle.customer.company_name || `${vehicle.customer.first_name} ${vehicle.customer.last_name}`}
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to={`/fahrzeuge/${id}`}>
            <Car className="h-3.5 w-3.5 mr-1.5" /> Fahrzeugdetails
          </Link>
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Aufträge',       value: stats.orders_count,   icon: Clipboard, color: 'text-blue-600',    bg: 'bg-blue-50' },
          { label: 'Rechnungen',     value: stats.invoices_count, icon: Receipt,   color: 'text-violet-600',  bg: 'bg-violet-50' },
          { label: 'Umsatz gesamt',  value: fmtMoney(stats.total_invoiced), icon: Euro, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Km aktuell',     value: stats.latest_mileage ? stats.latest_mileage.toLocaleString('de-DE') + ' km' : '–',
            icon: Gauge, color: 'text-orange-600', bg: 'bg-orange-50' },
          { label: 'Anhänge',        value: stats.images_count,   icon: Image,     color: 'text-purple-600',  bg: 'bg-purple-50' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-3 flex items-center gap-2">
                <div className={cn('rounded-lg p-2 shrink-0', s.bg)}>
                  <Icon className={cn('h-4 w-4', s.color)} />
                </div>
                <div className="min-w-0">
                  <p className={cn('text-sm font-bold truncate', s.color)}>{s.value}</p>
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {TYPE_FILTERS.map(f => (
          <button key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'px-3 py-1.5 rounded-full text-sm font-medium transition-colors',
              filter === f.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}>
            {f.label}
            {f.key !== 'all' && (
              <span className="ml-1 text-xs opacity-60">
                ({timeline.filter(e => e.type === f.key).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Ereignisse ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-10 text-center">Keine Ereignisse vorhanden.</p>
          ) : (
            <div className="relative">
              <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
              <div className="space-y-4">
                {filtered.map((event, idx) => {
                  const c = COLOR_MAP[event.color] ?? COLOR_MAP.gray;
                  const IconCmp = ICON_MAP[event.icon] ?? Clipboard;
                  return (
                    <div key={idx} className="flex gap-4 relative">
                      <div className={cn('h-8 w-8 rounded-full flex items-center justify-center shrink-0 z-10 border-2', c.bg, c.border)}>
                        <IconCmp className={cn('h-3.5 w-3.5', c.text)} />
                      </div>
                      <div className="flex-1 pb-1">
                        <div className={cn('rounded-lg border p-3', c.bg, c.border)}>
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <p className={cn('text-sm font-semibold', c.text)}>{event.title}</p>
                            <div className="flex items-center gap-2 shrink-0">
                              {event.invoice_status && (
                                <span className={cn('text-[11px] font-medium px-1.5 py-0.5 rounded-full', INVOICE_STATUS_COLORS[event.invoice_status])}>
                                  {INVOICE_STATUS_LABELS[event.invoice_status] ?? event.invoice_status}
                                </span>
                              )}
                              {event.order_number && (
                                <Link to={`/auftraege/${event.order_id}`}
                                  className="text-xs underline text-muted-foreground hover:text-foreground">
                                  #{event.order_number}
                                </Link>
                              )}
                              {event.invoice_number && (
                                <Link to={`/rechnungen/${event.invoice_id}`}
                                  className="text-xs underline text-muted-foreground hover:text-foreground">
                                  {event.invoice_number}
                                </Link>
                              )}
                            </div>
                          </div>
                          {event.detail && (
                            <p className="text-xs text-muted-foreground mt-1">{event.detail}</p>
                          )}
                          {event.is_image && event.url && (
                            <a href={event.url} target="_blank" rel="noopener noreferrer" className="mt-2 block">
                              <img src={event.url} alt={event.title}
                                className="max-h-32 rounded border object-cover" />
                            </a>
                          )}
                          {event.changed_by && (
                            <p className="text-xs text-muted-foreground/70 mt-1">von {event.changed_by}</p>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5 ml-1">
                          {new Date(event.date).toLocaleString('de-DE', {
                            day: '2-digit', month: '2-digit', year: 'numeric',
                            hour: '2-digit', minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
