import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer, Vehicle, User } from '@/types';

const schema = z.object({
  customer_id: z.number().min(1, 'Pflichtfeld'),
  vehicle_id: z.number().min(1, 'Pflichtfeld'),
  assigned_to: z.number().nullable().optional(),
  type: z.enum(['inspektion', 'reparatur', 'tuev_hu_au', 'reifenwechsel', 'lackierung', 'unfall', 'sonstiges']),
  priority: z.enum(['niedrig', 'normal', 'hoch', 'dringend']),
  title: z.string().min(1, 'Pflichtfeld'),
  description: z.string().nullable().optional(),
  internal_notes: z.string().nullable().optional(),
  estimated_completion_date: z.string().nullable().optional(),
  sla_due_at: z.string().nullable().optional(),
  intake_mileage: z.number().nullable().optional(),
  intake_notes: z.string().nullable().optional(),
});

type FormData = z.infer<typeof schema>;

const TYPE_LABELS = [
  { value: 'inspektion', label: 'Inspektion' },
  { value: 'reparatur', label: 'Reparatur' },
  { value: 'tuev_hu_au', label: 'TÜV / HU+AU' },
  { value: 'reifenwechsel', label: 'Reifenwechsel' },
  { value: 'lackierung', label: 'Lackierung' },
  { value: 'unfall', label: 'Unfallschaden' },
  { value: 'sonstiges', label: 'Sonstiges' },
];

export default function OrderFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(isEdit);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mechanics, setMechanics] = useState<User[]>([]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      customer_id: 0, vehicle_id: 0, assigned_to: null,
      type: 'reparatur', priority: 'normal', title: '',
      description: '', internal_notes: '',
      estimated_completion_date: '', sla_due_at: '',
      intake_mileage: null, intake_notes: '',
    },
  });

  const watchCustomer = form.watch('customer_id');

  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } }).then((r) => setCustomers(r.data.data ?? []));
    api.get('/users', { params: { per_page: 100 } }).then((r) => setMechanics(r.data.data ?? r.data.users ?? []));
    if (isEdit) {
      api.get(`/orders/${id}`)
        .then((res) => {
          const o = res.data.data ?? res.data;
          form.reset({
            customer_id: o.customer_id, vehicle_id: o.vehicle_id,
            assigned_to: o.assigned_to ?? null, type: o.type,
            priority: o.priority, title: o.title,
            description: o.description ?? '', internal_notes: o.internal_notes ?? '',
            estimated_completion_date: o.estimated_completion_date?.slice(0, 10) ?? '',
            sla_due_at: o.sla_due_at?.slice(0, 10) ?? '',
            intake_mileage: null, intake_notes: '',
          });
          if (o.customer_id) {
            api.get('/vehicles', { params: { customer_id: o.customer_id, per_page: 100 } })
              .then((r) => setVehicles(r.data.data ?? []));
          }
        })
        .catch(() => toast.error('Auftrag konnte nicht geladen werden.'))
        .finally(() => setFetching(false));
    }
  }, [id, isEdit, form]);

  useEffect(() => {
    if (watchCustomer && watchCustomer > 0) {
      api.get('/vehicles', { params: { customer_id: watchCustomer, per_page: 100 } })
        .then((r) => setVehicles(r.data.data ?? []));
    } else {
      setVehicles([]);
    }
  }, [watchCustomer]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/orders/${id}`, data);
        toast.success('Auftrag aktualisiert.');
        navigate(`/auftraege/${id}`);
      } else {
        const res = await api.post('/orders', data);
        toast.success('Auftrag erstellt.');
        navigate(`/auftraege/${res.data.data?.id ?? res.data.id}`);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  if (fetching) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Auftrag bearbeiten' : 'Neuer Auftrag'}</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Auftragsdetails</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="customer_id" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>Kunde *</FormLabel>
                  <Select onValueChange={(v) => { field.onChange(Number(v)); form.setValue('vehicle_id', 0); }} value={String(field.value || '')}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Kunde wählen…" /></SelectTrigger></FormControl>
                    <SelectContent>{customers.map((c) => (<SelectItem key={c.id} value={String(c.id)}>{c.first_name} {c.last_name}{c.company_name ? ` – ${c.company_name}` : ''}</SelectItem>))}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="vehicle_id" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>Fahrzeug *</FormLabel>
                  <Select onValueChange={(v) => field.onChange(Number(v))} value={String(field.value || '')} disabled={vehicles.length === 0}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Fahrzeug wählen…" /></SelectTrigger></FormControl>
                    <SelectContent>{vehicles.map((v) => (<SelectItem key={v.id} value={String(v.id)}>{v.license_plate} – {v.brand} {v.model}</SelectItem>))}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="type" render={({ field }) => (
                <FormItem>
                  <FormLabel>Auftragstyp *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{TYPE_LABELS.map((t) => (<SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>))}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="priority" render={({ field }) => (
                <FormItem>
                  <FormLabel>Priorität *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="niedrig">Niedrig</SelectItem>
                      <SelectItem value="normal">Normal</SelectItem>
                      <SelectItem value="hoch">Hoch</SelectItem>
                      <SelectItem value="dringend">Dringend</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Titel *</FormLabel><FormControl><Input {...field} placeholder="z.B. Ölwechsel + Inspektion" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Beschreibung</FormLabel><FormControl><Textarea rows={3} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="internal_notes" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Interne Notizen</FormLabel><FormControl><Textarea rows={2} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="assigned_to" render={({ field }) => (
                <FormItem>
                  <FormLabel>Zuständiger Mechaniker</FormLabel>
                  <Select onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))} value={field.value ? String(field.value) : 'none'}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Keiner" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="none">Keiner</SelectItem>
                      {mechanics.map((m) => (<SelectItem key={m.id} value={String(m.id)}>{m.name}</SelectItem>))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="estimated_completion_date" render={({ field }) => (
                <FormItem><FormLabel>Geschätztes Fertigstellungsdatum</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="intake_mileage" render={({ field }) => (
                <FormItem><FormLabel>Kilometerstand (Eingang)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="intake_notes" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Annahmenotizen</FormLabel><FormControl><Textarea rows={2} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Speichern
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>Abbrechen</Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
