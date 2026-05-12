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
import type { Customer } from '@/types';

const schema = z.object({
  customer_id: z.number().min(1, 'Pflichtfeld'),
  license_plate: z.string().min(1, 'Pflichtfeld'),
  vin: z.string().nullable().optional(),
  brand: z.string().min(1, 'Pflichtfeld'),
  model: z.string().min(1, 'Pflichtfeld'),
  year: z.number().nullable().optional(),
  color: z.string().nullable().optional(),
  engine_type: z.enum(['benzin', 'diesel', 'elektro', 'hybrid', 'gas']),
  engine_displacement: z.number().nullable().optional(),
  power_hp: z.number().nullable().optional(),
  first_registration: z.string().nullable().optional(),
  tuev_date: z.string().nullable().optional(),
  au_date: z.string().nullable().optional(),
  mileage: z.number().nullable().optional(),
  notes: z.string().nullable().optional(),
});

type FormData = z.infer<typeof schema>;

export default function VehicleFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      customer_id: 0, license_plate: '', vin: '', brand: '', model: '',
      year: new Date().getFullYear(), color: '', engine_type: 'benzin',
      engine_displacement: null, power_hp: null, first_registration: '',
      tuev_date: '', au_date: '', mileage: null, notes: '',
    },
  });

  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } })
      .then((r) => setCustomers(r.data.data ?? []));
    if (isEdit) {
      api.get(`/vehicles/${id}`)
        .then((res) => {
          const v = res.data.vehicle?.data ?? res.data.data ?? res.data.vehicle ?? res.data;
          form.reset({
            customer_id: v.customer_id,
            license_plate: v.license_plate ?? '',
            vin: v.vin ?? '',
            brand: v.brand ?? '',
            model: v.model ?? '',
            year: v.year ?? null,
            color: v.color ?? '',
            engine_type: v.engine_type ?? 'benzin',
            engine_displacement: v.engine_displacement ?? null,
            power_hp: v.power_hp ?? null,
            first_registration: v.first_registration?.slice(0, 10) ?? '',
            tuev_date: v.tuev_date?.slice(0, 10) ?? '',
            au_date: v.au_date?.slice(0, 10) ?? '',
            mileage: v.mileage ?? null,
            notes: v.notes ?? '',
          });
        })
        .catch(() => toast.error('Fahrzeug konnte nicht geladen werden.'))
        .finally(() => setFetching(false));
    }
  }, [id, isEdit, form]);

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/vehicles/${id}`, data);
        toast.success('Fahrzeug aktualisiert.');
        navigate(`/fahrzeuge/${id}`);
      } else {
        const res = await api.post('/vehicles', data);
        toast.success('Fahrzeug erstellt.');
        navigate(`/fahrzeuge/${res.data.data?.id ?? res.data.id}`);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Fehler beim Speichern.');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Fahrzeug bearbeiten' : 'Neues Fahrzeug'}</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Fahrzeugdaten</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="customer_id" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>Kunde *</FormLabel>
                  <Select onValueChange={(v) => field.onChange(Number(v))} value={String(field.value || '')}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Kunde wählen…" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {customers.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>{c.first_name} {c.last_name}{c.company_name ? ` – ${c.company_name}` : ''}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="license_plate" render={({ field }) => (
                <FormItem><FormLabel>Kennzeichen *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="vin" render={({ field }) => (
                <FormItem><FormLabel>FIN / VIN</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="brand" render={({ field }) => (
                <FormItem><FormLabel>Marke *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="model" render={({ field }) => (
                <FormItem><FormLabel>Modell *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="year" render={({ field }) => (
                <FormItem><FormLabel>Baujahr</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="color" render={({ field }) => (
                <FormItem><FormLabel>Farbe</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="engine_type" render={({ field }) => (
                <FormItem>
                  <FormLabel>Antrieb *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="benzin">Benzin</SelectItem>
                      <SelectItem value="diesel">Diesel</SelectItem>
                      <SelectItem value="elektro">Elektro</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                      <SelectItem value="gas">Gas</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="power_hp" render={({ field }) => (
                <FormItem><FormLabel>Leistung (PS)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="mileage" render={({ field }) => (
                <FormItem><FormLabel>Kilometerstand</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="first_registration" render={({ field }) => (
                <FormItem><FormLabel>Erstzulassung</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="tuev_date" render={({ field }) => (
                <FormItem><FormLabel>TÜV / HU fällig</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="au_date" render={({ field }) => (
                <FormItem><FormLabel>AU fällig</FormLabel><FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Notizen</FormLabel><FormControl><Textarea rows={3} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Speichern
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>Abbrechen</Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
