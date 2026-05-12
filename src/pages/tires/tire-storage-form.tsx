import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface TireStorageFormProps {
  initial?: Record<string, unknown> | null;
  onSaved: () => void;
  onCancel: () => void;
}

const schema = z.object({
  customer_id: z.string().min(1, 'Pflichtfeld'),
  vehicle_id: z.string().nullable().optional(),
  tire_brand: z.string().nullable().optional(),
  tire_size: z.string().nullable().optional(),
  quantity: z.number().int().min(1),
  season: z.enum(['sommer', 'winter', 'ganzjahr']),
  storage_location: z.string().nullable().optional(),
  tread_depth_mm: z.number().nullable().optional(),
  stored_at: z.string().min(1, 'Pflichtfeld'),
  notes: z.string().nullable().optional(),
});

type FormData = z.infer<typeof schema>;

interface Customer { id: number; first_name: string; last_name: string; }
interface Vehicle { id: number; license_plate: string; brand: string; model: string; }

export default function TireStorageForm({ initial, onSaved, onCancel }: TireStorageFormProps) {
  const isEdit = Boolean(initial?.id);
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      customer_id: String(initial?.customer_id ?? ''),
      vehicle_id: initial?.vehicle_id ? String(initial.vehicle_id) : '',
      tire_brand: String(initial?.tire_brand ?? ''),
      tire_size: String(initial?.tire_size ?? ''),
      quantity: Number(initial?.quantity ?? 4),
      season: (initial?.season as any) ?? 'winter',
      storage_location: String(initial?.storage_location ?? ''),
      tread_depth_mm: initial?.tread_depth_mm ? Number(initial.tread_depth_mm) : undefined,
      stored_at: String(initial?.stored_at ?? new Date().toISOString().slice(0, 10)),
      notes: String(initial?.notes ?? ''),
    },
  });

  const customerId = form.watch('customer_id');

  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } })
      .then((res) => setCustomers(res.data.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (customerId) {
      api.get('/vehicles', { params: { customer_id: customerId, per_page: 100 } })
        .then((res) => setVehicles(res.data.data ?? []))
        .catch(() => {});
    } else {
      setVehicles([]);
    }
  }, [customerId]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    try {
      const payload = { ...data, customer_id: Number(data.customer_id), vehicle_id: data.vehicle_id ? Number(data.vehicle_id) : null };
      if (isEdit) {
        await api.put(`/tire-storages/${initial!.id}`, payload);
        toast.success('Einlagerung aktualisiert.');
      } else {
        await api.post('/tire-storages', payload);
        toast.success('Einlagerung erstellt.');
      }
      onSaved();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler beim Speichern.'); }
    finally { setSaving(false); }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 p-1">
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="customer_id" render={({ field }) => (
            <FormItem className="col-span-2"><FormLabel>Kunde *</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue placeholder="Kunde auswählen" /></SelectTrigger>
                <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.first_name} {c.last_name}</SelectItem>)}</SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="vehicle_id" render={({ field }) => (
            <FormItem className="col-span-2"><FormLabel>Fahrzeug</FormLabel>
              <Select value={field.value ?? ''} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue placeholder="Fahrzeug auswählen" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Kein Fahrzeug</SelectItem>
                  {vehicles.map((v) => <SelectItem key={v.id} value={String(v.id)}>{v.license_plate} – {v.brand} {v.model}</SelectItem>)}
                </SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="tire_brand" render={({ field }) => (<FormItem><FormLabel>Reifenmarke</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="tire_size" render={({ field }) => (<FormItem><FormLabel>Reifengröße</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="205/55 R16" /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="season" render={({ field }) => (
            <FormItem><FormLabel>Saison</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="sommer">Sommer</SelectItem><SelectItem value="winter">Winter</SelectItem><SelectItem value="ganzjahr">Ganzjahr</SelectItem></SelectContent>
              </Select><FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="quantity" render={({ field }) => (<FormItem><FormLabel>Anzahl *</FormLabel><FormControl><Input type="number" min={1} {...field} onChange={(e) => field.onChange(Number(e.target.value))} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="tread_depth_mm" render={({ field }) => (<FormItem><FormLabel>Profiltiefe (mm)</FormLabel><FormControl><Input type="number" step="0.1" {...field} value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="storage_location" render={({ field }) => (<FormItem><FormLabel>Lagerplatz</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="stored_at" render={({ field }) => (<FormItem><FormLabel>Einlagerdatum *</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
          <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Notizen</FormLabel><FormControl><Textarea rows={2} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
        </div>
        <div className="flex gap-2 pt-2">
          <Button type="submit" disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Speichern</Button>
          <Button type="button" variant="outline" onClick={onCancel}>Abbrechen</Button>
        </div>
      </form>
    </Form>
  );
}
