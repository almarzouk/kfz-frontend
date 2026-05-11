import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Wrench, Car, User, Clock, AlertTriangle, CheckCircle2,
  RefreshCw, ChevronRight, ExternalLink, Loader2,
  ClipboardList, CalendarDays,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';
import { cn } from '@/lib/utils';
import OrderTimeTracker from '@/components/order-time-tracker';

/* ─── Types ─────────────────────────────────────────────── */
interface MechOrder {
  id: number;
  order_number: string;
  title: string;
  type: string;
  status: string;
  priority: string;
  description: string | null;
  internal_notes: string | null;
  estimated_completion_date: string | null;
  estimated_minutes: number | null;
  customer: { id: number; first_name: string; last_name: string; company_name: string | null } | null;
  vehicle: { id: number; brand: string; model: string; license_plate: string; year: number | null } | null;
}

/* ─── Config ─────────────────────────────────────────────── */
const STATUS_OPTIONS = [
  { value: 'angenommen',        label: 'Angenommen',        color: 'bg-blue-100 text-blue-700' },
  { value: 'diagnose',          label: 'Diagnose',          color: 'bg-indigo-100 text-indigo-700' },
  { value: 'in_bearbeitung',    label: 'In Bearbeitung',    color: 'bg-orange-100 text-orange-700' },
  { value: 'wartend_auf_teile', label: 'Warte auf Teile',   color: 'bg-amber-100 text-amber-700' },
  { value: 'qualitaetskontrolle', label: 'Qualitätskontrolle', color: 'bg-cyan-100 text-cyan-700' },
  { value: 'fertig',            label: 'Fertig',            color: 'bg-emerald-100 text-emerald-700' },
];

const PRIORITY_COLORS: Record<string, string> = {
  niedrig: 'bg-slate-100 text-slate-600',
  normal:  'bg-blue-100 text-blue-700',
  hoch:    'bg-orange-100 text-orange-700',
  dringend:'bg-red-100 text-red-600',
};

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev_hu_au: 'TÜV/HU',
  reifenwechsel: 'Reifenwechsel', lackierung: 'Lackierung', unfall: 'Unfall', sonstiges: 'Sonstiges',
};

function statusConfig(s: string) {
  return STATUS_OPTIONS.find(x => x.value === s) ?? { label: s, color: 'bg-slate-100 text-slate-600' };
}

/* ─── Component ─────────────────────────────────────────── */
export default function MechanikerView() {
  const { user } = useAuthStore();
  const [orders, setOrders]           = useState<MechOrder[]>([]);
  const [loading, setLoading]         = useState(true);
  const [filter, setFilter]           = useState<string>('active');
  const [selected, setSelected]       = useState<MechOrder | null>(null);
  const [showDetail, setShowDetail]   = useState(false);
  const [noteText, setNoteText]       = useState('');
  const [savingNote, setSavingNote]   = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const params: Record<string, any> = { per_page: 50 };
    if (user?.id) params.assigned_to = user.id;
    if (filter === 'active') params.exclude_statuses = 'fertig,abgeholt,storniert';
    if (filter === 'fertig')  params.status = 'fertig';
    api.get('/orders', { params })
      .then(res => setOrders(res.data.data ?? []))
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [user?.id, filter]);

  useEffect(() => { load(); }, [load]);

  const openDetail = (order: MechOrder) => {
    setSelected(order);
    setNoteText(order.internal_notes ?? '');
    setShowDetail(true);
  };

  const handleStatusChange = async (orderId: number, newStatus: string) => {
    setUpdatingStatus(true);
    try {
      await api.put(`/orders/${orderId}/status`, { status: newStatus });
      toast.success('Status aktualisiert.');
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
      if (selected?.id === orderId) setSelected(prev => prev ? { ...prev, status: newStatus } : prev);
      if (filter === 'active' && newStatus === 'fertig') load();
    } catch {
      toast.error('Fehler beim Aktualisieren.');
    } finally { setUpdatingStatus(false); }
  };

  const handleSaveNote = async () => {
    if (!selected) return;
    setSavingNote(true);
    try {
      await api.put(`/orders/${selected.id}`, { internal_notes: noteText });
      toast.success('Notiz gespeichert.');
      setOrders(prev => prev.map(o => o.id === selected.id ? { ...o, internal_notes: noteText } : o));
      setSelected(prev => prev ? { ...prev, internal_notes: noteText } : prev);
    } catch { toast.error('Fehler.'); } finally { setSavingNote(false); }
  };

  /* Stats */
  const allOrders = orders;
  const activeCount = allOrders.filter(o => !['fertig','abgeholt','storniert'].includes(o.status)).length;
  const dringendCount = allOrders.filter(o => o.priority === 'dringend').length;
  const fertigCount = allOrders.filter(o => o.status === 'fertig').length;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-6 text-white shadow-lg">
        <div className="relative z-10 flex items-start justify-between flex-wrap gap-3">
          <div>
            <p className="text-sm font-medium opacity-80">Werkstatt-Ansicht</p>
            <h1 className="mt-1 text-2xl font-bold">Meine Aufgaben</h1>
            <p className="mt-1 text-sm opacity-75">
              {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={load} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
        <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-white/10" />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Aktive Aufträge', value: activeCount, color: 'text-orange-600', bg: 'bg-orange-50', icon: Wrench },
          { label: 'Dringend', value: dringendCount, color: 'text-red-600', bg: 'bg-red-50', icon: AlertTriangle },
          { label: 'Fertig (heute)', value: fertigCount, color: 'text-emerald-600', bg: 'bg-emerald-50', icon: CheckCircle2 },
        ].map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={cn('rounded-xl p-2.5', s.bg)}>
                  <Icon className={cn('h-5 w-5', s.color)} />
                </div>
                <div>
                  <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {[
          { key: 'active', label: 'Aktiv' },
          { key: 'all',    label: 'Alle' },
          { key: 'fertig', label: 'Fertig' },
        ].map(f => (
          <button key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors',
              filter === f.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <ClipboardList className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p>Keine Aufträge vorhanden.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {orders.map(order => {
            const sc = statusConfig(order.status);
            return (
              <Card
                key={order.id}
                className={cn(
                  'relative overflow-hidden cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5',
                  order.priority === 'dringend' && 'ring-2 ring-red-300'
                )}
                onClick={() => openDetail(order)}
              >
                {order.priority === 'dringend' && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 to-red-400" />
                )}
                <CardContent className="p-4 space-y-3">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-muted-foreground">{order.order_number}</p>
                      <p className="font-semibold text-sm leading-snug mt-0.5">{order.title}</p>
                    </div>
                    <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0', PRIORITY_COLORS[order.priority])}>
                      {order.priority}
                    </span>
                  </div>

                  {/* Vehicle */}
                  {order.vehicle && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Car className="h-3.5 w-3.5" />
                      <span className="font-medium">{order.vehicle.brand} {order.vehicle.model}</span>
                      <span className="text-xs">· {order.vehicle.license_plate}</span>
                    </div>
                  )}

                  {/* Customer */}
                  {order.customer && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <User className="h-3.5 w-3.5" />
                      {order.customer.company_name || `${order.customer.first_name} ${order.customer.last_name}`}
                    </div>
                  )}

                  {/* Type */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                      {TYPE_LABELS[order.type] ?? order.type}
                    </span>
                    {order.estimated_minutes && (
                      <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                        <Clock className="h-3 w-3" />
                        {Math.floor(order.estimated_minutes / 60)}h {order.estimated_minutes % 60 > 0 ? (order.estimated_minutes % 60) + 'Min.' : ''}
                      </span>
                    )}
                  </div>

                  {/* Due date */}
                  {order.estimated_completion_date && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      Fällig: {new Date(order.estimated_completion_date).toLocaleDateString('de-DE')}
                    </div>
                  )}

                  {/* Status Quick-Update */}
                  <div className="pt-1" onClick={e => e.stopPropagation()}>
                    <Select
                      value={order.status}
                      onValueChange={val => val && handleStatusChange(order.id, val)}
                      disabled={updatingStatus}
                    >
                      <SelectTrigger className={cn('h-8 text-xs font-semibold', sc.color)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map(s => (
                          <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-muted-foreground">Tippen für Details</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="font-mono text-sm text-muted-foreground">{selected.order_number}</span>
                  <span>{selected.title}</span>
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-2">
                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Fahrzeug</p>
                    <p className="font-medium mt-0.5">
                      {selected.vehicle
                        ? `${selected.vehicle.brand} ${selected.vehicle.model} · ${selected.vehicle.license_plate}`
                        : '–'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Kunde</p>
                    <p className="font-medium mt-0.5">
                      {selected.customer
                        ? (selected.customer.company_name || `${selected.customer.first_name} ${selected.customer.last_name}`)
                        : '–'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Typ</p>
                    <p className="font-medium mt-0.5">{TYPE_LABELS[selected.type] ?? selected.type}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Priorität</p>
                    <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full', PRIORITY_COLORS[selected.priority])}>
                      {selected.priority}
                    </span>
                  </div>
                </div>

                {/* Description */}
                {selected.description && (
                  <div className="rounded-lg bg-muted/40 p-3">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Beschreibung</p>
                    <p className="text-sm whitespace-pre-wrap">{selected.description}</p>
                  </div>
                )}

                {/* Status Change */}
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Status aktualisieren</p>
                  <div className="flex flex-wrap gap-2">
                    {STATUS_OPTIONS.map(s => (
                      <button
                        key={s.value}
                        disabled={updatingStatus}
                        onClick={() => handleStatusChange(selected.id, s.value)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs font-semibold border transition-all',
                          selected.status === s.value
                            ? s.color + ' border-current scale-105 shadow-sm'
                            : 'bg-background border-border hover:bg-muted'
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Internal Notes */}
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Interne Notizen</p>
                  <Textarea
                    value={noteText}
                    onChange={e => setNoteText(e.target.value)}
                    rows={3}
                    className="resize-none text-sm"
                    placeholder="Notizen für die Werkstatt..."
                  />
                  <Button size="sm" onClick={handleSaveNote} disabled={savingNote}>
                    {savingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                    Notiz speichern
                  </Button>
                </div>

                {/* Time Tracker */}
                <OrderTimeTracker orderId={selected.id} canEdit={true} />
              </div>

              <DialogFooter>
                <Button variant="outline" asChild>
                  <Link to={`/auftraege/${selected.id}`} target="_blank">
                    <ExternalLink className="h-4 w-4 mr-2" /> Vollansicht öffnen
                  </Link>
                </Button>
                <Button variant="outline" onClick={() => setShowDetail(false)}>Schließen</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
