import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { Loader2, Car, ClipboardList, AlertCircle, CheckCircle2, Clock, Receipt, CalendarDays, Plus, X } from 'lucide-react';
import api from '@/lib/api';

interface PortalCustomer {
  id: number;
  display_name: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
}

interface PortalVehicle {
  id: number;
  brand: string;
  model: string;
  license_plate: string;
  year: number | null;
  mileage: number | null;
  tuev_date: string | null;
  orders_count: number;
}

interface PortalOrder {
  id: number;
  order_number: string;
  vehicle_id: number;
  vehicle?: { id: number; brand: string; model: string; license_plate: string };
  type: string;
  status: string;
  priority: string;
  title: string;
  description: string | null;
  estimated_completion_date: string | null;
  actual_completion_date: string | null;
  total_gross: number;
  created_at: string;
}

const STATUS_STYLES: Record<string, { label: string; class: string }> = {
  neu:               { label: 'Neu',              class: 'bg-slate-100 text-slate-700' },
  angenommen:        { label: 'Angenommen',       class: 'bg-blue-100 text-blue-700' },
  diagnose:          { label: 'Diagnose',         class: 'bg-indigo-100 text-indigo-700' },
  in_bearbeitung:    { label: 'In Bearbeitung',   class: 'bg-orange-100 text-orange-700' },
  wartend_auf_teile: { label: 'Wartet auf Teile', class: 'bg-amber-100 text-amber-700' },
  qualitaetskontrolle: { label: 'Qualitätskontrolle', class: 'bg-cyan-100 text-cyan-700' },
  fertig:            { label: 'Fertig',           class: 'bg-emerald-100 text-emerald-700' },
  abholbereit:       { label: 'Abholbereit',      class: 'bg-teal-100 text-teal-700' },
  abgeholt:          { label: 'Abgeholt',         class: 'bg-teal-100 text-teal-600' },
  storniert:         { label: 'Storniert',        class: 'bg-red-100 text-red-700' },
};

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev_hu_au: 'TÜV/HU+AU',
  reifenwechsel: 'Reifenwechsel', lackierung: 'Lackierung', unfall: 'Unfallschaden', sonstiges: 'Sonstiges',
};

interface PortalInvoice {
  id: number;
  invoice_number: string;
  status: string;
  invoice_date: string;
  due_date: string;
  total_gross: number;
  total_paid: number;
  remaining: number;
}

interface PortalAppointment {
  id: number;
  title: string;
  type: string;
  status: string;
  start_datetime: string;
  end_datetime: string;
}

const INVOICE_STATUS: Record<string, { label: string; class: string }> = {
  entwurf: { label: 'Entwurf', class: 'bg-gray-100 text-gray-700' },
  versendet: { label: 'Versendet', class: 'bg-blue-100 text-blue-700' },
  bezahlt: { label: 'Bezahlt', class: 'bg-green-100 text-green-700' },
  ueberfaellig: { label: 'Überfällig', class: 'bg-red-100 text-red-700' },
  teilbezahlt: { label: 'Teilbezahlt', class: 'bg-yellow-100 text-yellow-700' },
  storniert: { label: 'Storniert', class: 'bg-gray-100 text-gray-500' },
};

const APPOINTMENT_TYPES = [
  { value: 'inspektion', label: 'Inspektion' },
  { value: 'reparatur',  label: 'Reparatur' },
  { value: 'wartung',    label: 'Wartung' },
  { value: 'diagnose',   label: 'Diagnose' },
  { value: 'tuev',       label: 'TÜV / HU' },
  { value: 'beratung',   label: 'Beratung' },
  { value: 'sonstiges',  label: 'Sonstiges' },
];

export default function CustomerPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [customer, setCustomer] = useState<PortalCustomer | null>(null);
  const [vehicles, setVehicles] = useState<PortalVehicle[]>([]);
  const [orders, setOrders] = useState<PortalOrder[]>([]);
  const [invoices, setInvoices] = useState<PortalInvoice[]>([]);
  const [appointments, setAppointments] = useState<PortalAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState<'orders' | 'vehicles' | 'invoices' | 'appointments'>('orders');

  // Booking form state
  const [showBooking, setShowBooking] = useState(false);
  const [bookTitle, setBookTitle]   = useState('');
  const [bookType, setBookType]     = useState('inspektion');
  const [bookDate, setBookDate]     = useState('');
  const [bookVehicle, setBookVehicle] = useState('');
  const [bookNotes, setBookNotes]   = useState('');
  const [booking, setBooking]       = useState(false);
  const [bookSuccess, setBookSuccess] = useState(false);
  const [bookError, setBookError]   = useState('');

  // Slot picker state
  type Slot = { start: string; end: string; start_datetime: string; end_datetime: string; available: boolean; overlaps: number };
  const [slots, setSlots]               = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [slotsMessage, setSlotsMessage] = useState('');

  const loadData = () => {
    if (!token) return;
    api.get(`/portal/${token}`)
      .then((res) => {
        setCustomer(res.data.customer);
        setVehicles(res.data.vehicles ?? []);
        setOrders(res.data.orders ?? []);
        setInvoices(res.data.invoices ?? []);
        setAppointments(res.data.upcoming_appointments ?? []);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [token]);

  // Load slots when date changes
  useEffect(() => {
    if (!bookDate) { setSlots([]); setSlotsMessage(''); setSelectedSlot(null); return; }
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    setSlotsMessage('');
    api.get('/portal/available-slots', { params: { date: bookDate, token } })
      .then(res => {
        setSlots(res.data.slots ?? []);
        if ((res.data.slots ?? []).length === 0) setSlotsMessage(res.data.message ?? 'Keine Zeitfenster verfügbar.');
      })
      .catch(() => setSlotsMessage('Fehler beim Laden der Zeitfenster.'))
      .finally(() => setLoadingSlots(false));
  }, [bookDate]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookError('');
    if (!bookTitle) { setBookError('Bitte einen Titel angeben.'); return; }
    if (!selectedSlot) { setBookError('Bitte ein Zeitfenster auswählen.'); return; }
    setBooking(true);
    try {
      await api.post(`/portal/${token}/appointments`, {
        title:          bookTitle,
        type:           bookType,
        start_datetime: selectedSlot.start_datetime,
        vehicle_id:     bookVehicle ? Number(bookVehicle) : undefined,
        notes:          bookNotes,
      });
      setBookSuccess(true);
      setShowBooking(false);
      setBookTitle(''); setBookDate(''); setBookNotes(''); setBookVehicle('');
      setSlots([]); setSelectedSlot(null);
      loadData();
    } catch (err: any) {
      setBookError(err.response?.data?.message ?? 'Fehler beim Buchen. Bitte versuchen Sie es erneut.');
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-white">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-white">
        <div className="text-center max-w-sm mx-auto p-8">
          <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-800 mb-2">Link ungültig</h1>
          <p className="text-slate-500 text-sm">
            Dieser Portal-Link ist abgelaufen oder ungültig. Bitte kontaktieren Sie Ihre Werkstatt für einen neuen Link.
          </p>
        </div>
      </div>
    );
  }

  const openOrders = orders.filter((o) => !['abgeholt', 'storniert'].includes(o.status));
  const closedOrders = orders.filter((o) => ['abgeholt', 'storniert'].includes(o.status));

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold text-base">
              {customer.first_name.charAt(0)}
            </div>
            <div>
              <p className="font-semibold text-sm">{customer.display_name}</p>
              <p className="text-xs text-slate-500">Kunden-Portal</p>
            </div>
          </div>
          <div className="text-right text-xs text-slate-400 hidden sm:block">
            {customer.email && <p>{customer.email}</p>}
            {customer.phone && <p>{customer.phone}</p>}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="pt-5 text-center">
              <p className="text-3xl font-bold text-blue-600">{openOrders.length}</p>
              <p className="text-xs text-slate-500 mt-0.5">Aktive Aufträge</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5 text-center">
              <p className="text-3xl font-bold text-emerald-600">{vehicles.length}</p>
              <p className="text-xs text-slate-500 mt-0.5">Fahrzeuge</p>
            </CardContent>
          </Card>
          <Card className="hidden sm:block">
            <CardContent className="pt-5 text-center">
              <p className="text-3xl font-bold text-slate-700">{orders.length}</p>
              <p className="text-xs text-slate-500 mt-0.5">Aufträge gesamt</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b overflow-x-auto">
          {([
            ['orders', 'Aufträge', ClipboardList],
            ['vehicles', 'Fahrzeuge', Car],
            ['invoices', 'Rechnungen', Receipt],
            ['appointments', 'Termine', CalendarDays],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key as any)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Orders */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {openOrders.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
                  Aktive Aufträge
                </h3>
                <div className="space-y-3">
                  {openOrders.map((o) => <OrderCard key={o.id} order={o} />)}
                </div>
              </section>
            )}
            {closedOrders.length > 0 && (
              <section>
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wide mb-3">
                  Abgeschlossen
                </h3>
                <div className="space-y-3">
                  {closedOrders.map((o) => <OrderCard key={o.id} order={o} />)}
                </div>
              </section>
            )}
            {orders.length === 0 && (
              <div className="text-center py-12">
                <ClipboardList className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-400">Keine Aufträge vorhanden</p>
              </div>
            )}
          </div>
        )}

        {/* Vehicles */}
        {activeTab === 'vehicles' && (
          <div className="space-y-3">
            {vehicles.length === 0 ? (
              <div className="text-center py-12">
                <Car className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-400">Keine Fahrzeuge vorhanden</p>
              </div>
            ) : (
              vehicles.map((v) => (
                <Card key={v.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-emerald-50 p-2.5">
                          <Car className="h-5 w-5 text-emerald-600" />
                        </div>
                        <div>
                          <p className="font-semibold">{v.brand} {v.model}</p>
                          <p className="text-sm text-slate-500">{v.license_plate}{v.year ? ` · ${v.year}` : ''}</p>
                        </div>
                      </div>
                      <Badge variant="outline">{v.orders_count} Aufträge</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
                      {v.mileage && (
                        <div>
                          <p className="text-slate-400 text-xs">Kilometerstand</p>
                          <p className="font-medium">{v.mileage.toLocaleString('de-DE')} km</p>
                        </div>
                      )}
                      {v.tuev_date && (
                        <div>
                          <p className="text-slate-400 text-xs">TÜV fällig</p>
                          <p className={`font-medium ${new Date(v.tuev_date) < new Date() ? 'text-red-600' : ''}`}>
                            {new Date(v.tuev_date).toLocaleDateString('de-DE')}
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {/* Invoices */}
        {activeTab === 'invoices' && (
          <div className="space-y-3">
            {invoices.length === 0 ? (
              <div className="text-center py-12">
                <Receipt className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-400">Keine Rechnungen vorhanden</p>
              </div>
            ) : invoices.map((inv) => (
              <Card key={inv.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-semibold text-sm">{inv.invoice_number}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${INVOICE_STATUS[inv.status]?.class ?? 'bg-gray-100 text-gray-600'}`}>
                          {INVOICE_STATUS[inv.status]?.label ?? inv.status}
                        </span>
                      </div>
                      <div className="flex gap-4 mt-1 text-xs text-slate-400">
                        <span>Datum: {new Date(inv.invoice_date).toLocaleDateString('de-DE')}</span>
                        <span>Fällig: {new Date(inv.due_date).toLocaleDateString('de-DE')}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-800">{Number(inv.total_gross).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}</p>
                      {inv.remaining > 0 && (
                        <p className="text-xs text-red-600 font-medium">
                          Offen: {Number(inv.remaining).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Appointments */}
        {activeTab === 'appointments' && (
          <div className="space-y-4">

            {/* Booking success banner */}
            {bookSuccess && (
              <div className="flex items-center gap-3 rounded-xl bg-green-50 border border-green-200 px-4 py-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-green-800">Termin angefragt!</p>
                  <p className="text-xs text-green-600">Wir werden uns in Kürze bei Ihnen melden.</p>
                </div>
                <button onClick={() => setBookSuccess(false)}><X className="h-4 w-4 text-green-500" /></button>
              </div>
            )}

            {/* Book button */}
            {!showBooking && (
              <Button
                onClick={() => setShowBooking(true)}
                className="w-full gap-2"
                variant="outline"
              >
                <Plus className="h-4 w-4" />
                Termin anfragen
              </Button>
            )}

            {/* Booking form — same experience as admin */}
            {showBooking && (
              <Card className="border-blue-200 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-blue-50 p-1.5">
                        <CalendarDays className="h-4 w-4 text-blue-600" />
                      </div>
                      <h3 className="font-semibold">Termin anfragen</h3>
                    </div>
                    <button onClick={() => { setShowBooking(false); setBookDate(''); setSlots([]); setSelectedSlot(null); }}
                      className="text-slate-400 hover:text-slate-600 rounded p-1 hover:bg-slate-100">
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form onSubmit={handleBook} className="space-y-4">
                    {bookError && (
                      <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {bookError}
                      </div>
                    )}

                    {/* Titel */}
                    <div className="space-y-1.5">
                      <Label>Bezeichnung *</Label>
                      <Input
                        placeholder="z.B. Ölwechsel und Inspektion"
                        value={bookTitle}
                        onChange={e => setBookTitle(e.target.value)}
                        required
                      />
                    </div>

                    {/* Typ + Fahrzeug */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Art *</Label>
                        <Select value={bookType} onValueChange={(v) => setBookType(v ?? '')}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {APPOINTMENT_TYPES.map(t => (
                              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {vehicles.length > 0 && (
                        <div className="space-y-1.5">
                          <Label>Fahrzeug</Label>
                          <Select value={bookVehicle} onValueChange={(v) => setBookVehicle(v ?? '')}>
                            <SelectTrigger>
                              <SelectValue placeholder="Auswählen…" />
                            </SelectTrigger>
                            <SelectContent>
                              {vehicles.map(v => (
                                <SelectItem key={v.id} value={String(v.id)}>
                                  {v.brand} {v.model} · {v.license_plate}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    {/* Datum & Zeitfenster — same as admin */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <CalendarDays className="h-4 w-4 text-slate-400" />
                        <span className="text-sm font-medium">Datum & Zeitfenster *</span>
                      </div>

                      <Input
                        type="date"
                        value={bookDate}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={e => setBookDate(e.target.value)}
                        className="w-48"
                      />

                      {bookDate && (
                        <div className="rounded-lg border bg-white p-4 space-y-4">
                          {loadingSlots ? (
                            <div className="flex items-center justify-center gap-2 text-sm text-slate-400 py-6">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Zeitfenster werden geladen…
                            </div>
                          ) : slots.length === 0 ? (
                            <p className="text-sm text-slate-400 text-center py-6">
                              {slotsMessage || 'Keine Zeitfenster für diesen Tag verfügbar.'}
                            </p>
                          ) : (
                            <>
                              {/* Legend */}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs text-slate-500">
                                  <span className="font-semibold text-green-600">
                                    {slots.filter(s => s.available).length}
                                  </span>{' '}
                                  von {slots.length} Zeitfenstern frei
                                </span>
                                <div className="flex items-center gap-3 text-xs text-slate-500">
                                  <span className="flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />
                                    Verfügbar
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                                    Ausgewählt
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" />
                                    Belegt
                                  </span>
                                </div>
                              </div>

                              {/* Slot badges */}
                              <div className="flex flex-wrap gap-2">
                                {slots.map(slot => {
                                  const isSelected = selectedSlot?.start === slot.start;
                                  return (
                                    <button
                                      key={slot.start}
                                      type="button"
                                      disabled={!slot.available}
                                      onClick={() => setSelectedSlot(slot)}
                                      className={cn(
                                        'px-3 py-1.5 rounded-full text-sm font-medium border transition-all',
                                        isSelected
                                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm scale-105'
                                          : slot.available
                                          ? 'border-green-500 text-green-800 bg-green-50 hover:bg-green-100 hover:scale-105 cursor-pointer'
                                          : 'border-slate-200 bg-slate-50 text-slate-300 cursor-not-allowed line-through'
                                      )}
                                    >
                                      {slot.start} – {slot.end}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Selected confirmation */}
                              {selectedSlot && (
                                <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2 border border-green-200">
                                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                                  Ausgewähltes Zeitfenster:{' '}
                                  <strong>{selectedSlot.start} – {selectedSlot.end} Uhr</strong>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Anmerkungen */}
                    <div className="space-y-1.5">
                      <Label>Anmerkungen</Label>
                      <Textarea
                        placeholder="Beschreiben Sie das Problem oder weitere Details…"
                        value={bookNotes}
                        onChange={e => setBookNotes(e.target.value)}
                        rows={3}
                        className="resize-none"
                      />
                    </div>

                    <div className="flex gap-3 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => { setShowBooking(false); setBookDate(''); setSlots([]); setSelectedSlot(null); }}
                      >
                        Abbrechen
                      </Button>
                      <Button type="submit" className="flex-1" disabled={booking || !selectedSlot}>
                        {booking ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        Termin anfragen
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Appointments list */}
            {appointments.length === 0 ? (
              <div className="text-center py-10">
                <CalendarDays className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-sm text-slate-400">Keine bevorstehenden Termine</p>
                <p className="text-xs text-slate-300 mt-1">Nutzen Sie die Schaltfläche oben, um einen Termin anzufragen</p>
              </div>
            ) : (
              <div className="space-y-3">
                {appointments.map((apt) => (
                  <Card key={apt.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-blue-50 p-2.5">
                          <CalendarDays className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-sm">{apt.title}</p>
                          <p className="text-xs text-slate-500">
                            {new Date(apt.start_datetime).toLocaleDateString('de-DE', {
                              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                            })}
                            {' · '}
                            {new Date(apt.start_datetime).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr
                          </p>
                        </div>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          {apt.status === 'geplant' ? 'Geplant' : apt.status}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-slate-400 pb-4">
          Haben Sie Fragen?{' '}
          {customer.phone && <a href={`tel:${customer.phone}`} className="underline">{customer.phone}</a>}
          {customer.phone && customer.email && ' · '}
          {customer.email && <a href={`mailto:${customer.email}`} className="underline">{customer.email}</a>}
        </p>
      </div>
    </div>
  );
}

function OrderCard({ order }: { order: PortalOrder }) {
  const status = STATUS_STYLES[order.status];
  const isActive = !['abgeholt', 'storniert', 'fertig'].includes(order.status);

  return (
    <Card className={isActive ? 'border-blue-200' : ''}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm">{order.order_number}</span>
              <Badge variant="outline">{TYPE_LABELS[order.type] ?? order.type}</Badge>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${status?.class ?? 'bg-slate-100 text-slate-600'}`}>
                {status?.label ?? order.status}
              </span>
            </div>
            <p className="text-sm mt-1 text-slate-700">{order.title}</p>
            {order.vehicle && (
              <p className="text-xs text-slate-400 mt-0.5">
                {order.vehicle.brand} {order.vehicle.model} · {order.vehicle.license_plate}
              </p>
            )}
          </div>
          {order.status === 'fertig' || order.status === 'abholbereit'
            ? <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
            : isActive
            ? <Clock className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
            : null
          }
        </div>
        <div className="flex items-center gap-4 mt-3 text-xs text-slate-400">
          <span>Erstellt: {new Date(order.created_at).toLocaleDateString('de-DE')}</span>
          {order.estimated_completion_date && (
            <span>Geplant: {new Date(order.estimated_completion_date).toLocaleDateString('de-DE')}</span>
          )}
          {order.total_gross > 0 && (
            <span className="ml-auto font-medium text-slate-700">
              {Number(order.total_gross).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
