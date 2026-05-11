import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ArrowLeft, Save, Loader2, CalendarDays, CheckCircle2, AlertTriangle, CheckCircle, Package } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer, Vehicle } from '@/types';

type Slot = {
  start: string;
  end: string;
  start_datetime: string;
  end_datetime: string;
  available: boolean;
  overlaps: number;
};

const appointmentSchema = z.object({
  customer_id: z.number().min(1, 'Kunde ist erforderlich'),
  vehicle_id: z.number().nullable().optional(),
  user_id: z.number().nullable().optional(),
  type: z.enum(['inspektion', 'reparatur', 'tuev', 'beratung', 'reifenwechsel', 'sonstiges']),
  status: z.enum(['geplant', 'bestaetigt', 'erschienen', 'nicht_erschienen', 'storniert']),
  title: z.string().min(1, 'Titel ist erforderlich'),
  description: z.string().nullable().optional(),
  start_datetime: z.string().min(1, 'Bitte ein Zeitfenster auswählen'),
  end_datetime: z.string().min(1, 'Bitte ein Zeitfenster auswählen'),
});

type AppointmentFormData = z.infer<typeof appointmentSchema>;

export default function AppointmentFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  // Tire storage check
  const [tireInfo, setTireInfo] = useState<{ hasSubscription: boolean; storesToires: boolean; planName?: string; tireCount?: number } | null>(null);

  // Slot picker state
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [slotsMessage, setSlotsMessage] = useState<string>('');

  const form = useForm<AppointmentFormData>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      customer_id: 0,
      vehicle_id: null,
      user_id: null,
      type: 'inspektion',
      status: 'geplant',
      title: '',
      description: '',
      start_datetime: '',
      end_datetime: '',
    },
  });

  const watchedCustomerId = form.watch('customer_id');
  const watchedType = form.watch('type');

  // Tire storage check when type=reifenwechsel and customer selected
  useEffect(() => {
    if (watchedType !== 'reifenwechsel' || !watchedCustomerId || watchedCustomerId === 0) {
      setTireInfo(null);
      return;
    }
    api.get(`/customers/${watchedCustomerId}/tire-storages`).then(res => {
      const tires: any[] = res.data ?? [];
      const stored = tires.filter((t: any) => t.status === 'eingelagert');
      // Also check subscription
      api.get(`/subscriptions`, { params: { customer_id: watchedCustomerId, status: 'aktiv', per_page: 5 } }).then(subRes => {
        const subs: any[] = subRes.data?.data ?? subRes.data?.subscriptions?.data ?? [];
        const hasSub = subs.length > 0;
        const storesSub = subs.some((s: any) => s.stores_tires || s.plan?.includes_tire_storage);
        const planName = subs[0]?.plan?.name;
        setTireInfo({ hasSubscription: hasSub, storesToires: storesSub, planName, tireCount: stored.length });
      }).catch(() => {
        setTireInfo({ hasSubscription: false, storesToires: false, tireCount: stored.length });
      });
    }).catch(() => setTireInfo(null));
  }, [watchedType, watchedCustomerId]);

  // Load customers
  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } })
      .then((res) => setCustomers(res.data.data ?? []))
      .catch(() => toast.error('Fehler beim Laden der Kunden.'));
  }, []);

  // Load vehicles when customer changes
  useEffect(() => {
    if (!watchedCustomerId || watchedCustomerId === 0) {
      setVehicles([]);
      return;
    }
    setLoadingVehicles(true);
    api.get('/vehicles', { params: { customer_id: watchedCustomerId, per_page: 100 } })
      .then((res) => setVehicles(res.data.data ?? []))
      .catch(() => toast.error('Fehler beim Laden der Fahrzeuge.'))
      .finally(() => setLoadingVehicles(false));
  }, [watchedCustomerId]);

  // Fetch available slots when date changes
  useEffect(() => {
    if (!selectedDate) {
      setSlots([]);
      setSlotsMessage('');
      return;
    }
    setLoadingSlots(true);
    setSlots([]);
    setSlotsMessage('');
    const params: Record<string, string> = { date: selectedDate };
    if (isEdit && id) params.exclude_id = id;

    api.get('/appointments/available-slots', { params })
      .then((res) => {
        const fetched: Slot[] = res.data.slots ?? [];
        setSlots(fetched);
        if (fetched.length === 0) {
          setSlotsMessage(res.data.message ?? 'Kein Arbeitstag – keine Zeitfenster verfügbar.');
        }
      })
      .catch(() => toast.error('Fehler beim Laden der Zeitfenster.'))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, isEdit, id]);

  // Load existing appointment for edit mode
  useEffect(() => {
    if (!isEdit || !id) return;
    api.get(`/appointments/${id}`)
      .then((res) => {
        const a = res.data.appointment;
        form.reset({
          customer_id: a.customer_id,
          vehicle_id: a.vehicle_id ?? null,
          user_id: a.user_id ?? null,
          type: a.type,
          status: a.status,
          title: a.title,
          description: a.description ?? '',
          start_datetime: a.start_datetime?.slice(0, 16) ?? '',
          end_datetime: a.end_datetime?.slice(0, 16) ?? '',
        });
        const dateStr   = a.start_datetime?.slice(0, 10) ?? '';
        const startTime = a.start_datetime?.slice(11, 16) ?? '';
        const endTime   = a.end_datetime?.slice(11, 16) ?? '';
        setSelectedDate(dateStr);
        setSelectedSlot({
          start: startTime,
          end: endTime,
          start_datetime: a.start_datetime ?? '',
          end_datetime: a.end_datetime ?? '',
          available: true,
          overlaps: 0,
        });
      })
      .catch(() => toast.error('Fehler beim Laden des Termins.'))
      .finally(() => setLoading(false));
  }, [id, isEdit, form]);

  const handleSlotSelect = (slot: Slot) => {
    if (!slot.available) return;
    setSelectedSlot(slot);
    form.setValue('start_datetime', slot.start_datetime.replace(' ', 'T').slice(0, 16), { shouldValidate: true });
    form.setValue('end_datetime',   slot.end_datetime.replace(' ', 'T').slice(0, 16),   { shouldValidate: true });
  };

  const onSubmit = async (data: AppointmentFormData) => {
    if (!data.start_datetime) {
      form.setError('start_datetime', { message: 'Bitte ein Zeitfenster auswählen.' });
      return;
    }
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, v === '' ? null : v])
    );
    try {
      if (isEdit) {
        await api.put(`/appointments/${id}`, payload);
        toast.success('Termin erfolgreich aktualisiert.');
      } else {
        await api.post('/appointments', payload);
        toast.success('Termin erfolgreich erstellt.');
      }
      navigate('/termine');
    } catch (err: any) {
      if (err.response?.status === 422) {
        const errs = err.response.data.errors ?? {};
        const first = Object.values(errs)[0] as string[] | undefined;
        toast.error(first?.[0] ?? 'Validierungsfehler.');
        Object.entries(errs).forEach(([field, messages]) => {
          form.setError(field as keyof AppointmentFormData, {
            message: (messages as string[])[0],
          });
        });
      } else {
        toast.error('Fehler beim Speichern.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const availableCount = slots.filter((s) => s.available).length;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/termine')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'Termin bearbeiten' : 'Neuer Termin'}</h1>
          <p className="text-muted-foreground text-sm">
            {isEdit ? 'Termindaten aktualisieren' : 'Neuen Termin anlegen'}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Termindaten</CardTitle>
          <CardDescription>Alle Felder mit * sind Pflichtfelder.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">

              {/* Kunde */}
              <FormField
                control={form.control}
                name="customer_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kunde *</FormLabel>
                    <Select
                      onValueChange={(v) => {
                        field.onChange(Number(v));
                        form.setValue('vehicle_id', null);
                      }}
                      value={field.value && field.value !== 0 ? String(field.value) : ''}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Kunde auswählen..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {customers.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.company_name ? c.company_name : `${c.first_name} ${c.last_name}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Fahrzeug (cascading) */}
              <FormField
                control={form.control}
                name="vehicle_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fahrzeug</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))}
                      value={field.value != null ? String(field.value) : 'none'}
                      disabled={!watchedCustomerId || loadingVehicles}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={loadingVehicles ? 'Lädt...' : 'Fahrzeug auswählen...'} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">Kein Fahrzeug</SelectItem>
                        {vehicles.map((v) => (
                          <SelectItem key={v.id} value={String(v.id)}>
                            {v.license_plate} – {v.brand} {v.model}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Typ + Status */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Typ *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="inspektion">Inspektion</SelectItem>
                          <SelectItem value="reparatur">Reparatur</SelectItem>
                          <SelectItem value="tuev">TÜV</SelectItem>
                          <SelectItem value="beratung">Beratung</SelectItem>
                          <SelectItem value="reifenwechsel">Reifenwechsel</SelectItem>
                          <SelectItem value="sonstiges">Sonstiges</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="geplant">Geplant</SelectItem>
                          <SelectItem value="bestaetigt">Bestätigt</SelectItem>
                          <SelectItem value="erschienen">Erschienen</SelectItem>
                          <SelectItem value="nicht_erschienen">Nicht erschienen</SelectItem>
                          <SelectItem value="storniert">Storniert</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Reifenwechsel – Abo & Lagercheck */}
              {watchedType === 'reifenwechsel' && tireInfo && (
                <div className={`rounded-lg border p-3 text-sm space-y-1 ${tireInfo.storesToires ? 'border-blue-300 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-700' : 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700'}`}>
                  <p className="font-medium flex items-center gap-1">
                    Reifenlager-Info
                  </p>
                  {tireInfo.hasSubscription ? (
                    <p className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-green-500" /> Aktives Abonnement: <strong>{tireInfo.planName ?? 'Vorhanden'}</strong></p>
                  ) : (
                    <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400"><AlertTriangle className="w-4 h-4" /> Kein aktives Abonnement</p>
                  )}
                  {tireInfo.storesToires ? (
                    <p className="flex items-center gap-1.5"><CheckCircle className="w-4 h-4 text-green-500" /> Reifenlagerung im Plan inkludiert</p>
                  ) : (
                    <p className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400"><AlertTriangle className="w-4 h-4" /> Reifenlagerung nicht im Abo inkludiert</p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-gray-500" /> Aktuell eingelagert: <strong>{tireInfo.tireCount ?? 0} Satz/Sätze</strong>
                  </p>
                </div>
              )}

              {/* Titel */}
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Titel *</FormLabel>
                    <FormControl>
                      <Input placeholder="z.B. Ölwechsel und Inspektion" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* ─── DATUM & ZEITFENSTER ─── */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Datum & Zeitfenster *</span>
                </div>

                {/* Date picker */}
                <Input
                  type="date"
                  value={selectedDate}
                  min={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })()}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedSlot(null);
                    form.setValue('start_datetime', '');
                    form.setValue('end_datetime', '');
                  }}
                  className="w-48"
                />

                {/* Slot grid – only when date selected */}
                {selectedDate && (
                  <div className="rounded-lg border bg-card p-4 space-y-4">
                    {loadingSlots ? (
                      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-6">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Zeitfenster werden geladen...
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-6">
                        {slotsMessage || 'Keine Zeitfenster für diesen Tag verfügbar.'}
                      </p>
                    ) : (
                      <>
                        {/* Legend + count */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-muted-foreground">
                            <span className="font-semibold text-green-600 dark:text-green-400">{availableCount}</span>{' '}
                            von {slots.length} Zeitfenstern frei
                          </span>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />
                              Verfügbar
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" />
                              Ausgewählt
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-muted-foreground/40 inline-block" />
                              Belegt
                            </span>
                          </div>
                        </div>

                        {/* Slot badges */}
                        <div className="flex flex-wrap gap-2">
                          {slots.map((slot) => {
                            const isSelected =
                              selectedSlot?.start === slot.start &&
                              selectedSlot?.end === slot.end;
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                disabled={!slot.available}
                                onClick={() => handleSlotSelect(slot)}
                                title={
                                  slot.available
                                    ? `${slot.start} – ${slot.end} Uhr buchen`
                                    : 'Dieses Zeitfenster ist bereits belegt'
                                }
                                className={cn(
                                  'px-3 py-1.5 rounded-full text-sm font-medium border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                  isSelected
                                    ? 'bg-primary text-primary-foreground border-primary shadow-sm scale-105'
                                    : slot.available
                                    ? 'border-green-500 text-green-800 bg-green-50 hover:bg-green-100 hover:scale-105 dark:bg-green-950/50 dark:text-green-300 dark:border-green-600 cursor-pointer'
                                    : 'border-border bg-muted/40 text-muted-foreground cursor-not-allowed opacity-50 line-through'
                                )}
                              >
                                {slot.start} – {slot.end}
                              </button>
                            );
                          })}
                        </div>

                        {/* Selected slot confirmation banner */}
                        {selectedSlot && (
                          <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-950/30 rounded-md px-3 py-2 border border-green-200 dark:border-green-800">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            Ausgewähltes Zeitfenster:{' '}
                            <strong>
                              {selectedSlot.start} – {selectedSlot.end} Uhr
                            </strong>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Validation error for slot selection */}
                <FormField
                  control={form.control}
                  name="start_datetime"
                  render={() => <FormMessage />}
                />
              </div>

              {/* Beschreibung */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Beschreibung</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Optionale Notizen oder Details zum Termin..."
                        rows={4}
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button type="submit" disabled={saving} className="flex-1">
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  {isEdit ? 'Aktualisieren' : 'Speichern'}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/termine')}>
                  Abbrechen
                </Button>
              </div>

            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
