import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { ArrowLeft, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer, Vehicle, Part } from '@/types';

const laborItemSchema = z.object({
  description: z.string().min(1, 'Pflichtfeld'),
  hours: z.number().min(0),
  hourly_rate: z.number().min(0),
});

const partItemSchema = z.object({
  part_id: z.number().nullable().optional(),
  description: z.string().min(1, 'Pflichtfeld'),
  quantity: z.number().min(0),
  unit_price: z.number().min(0),
  discount_percent: z.number().min(0).max(100),
});

const schema = z.object({
  customer_id: z.number().min(1, 'Pflichtfeld'),
  vehicle_id: z.number().nullable().optional(),
  title: z.string().min(1, 'Pflichtfeld'),
  description: z.string().nullable().optional(),
  valid_until: z.string().nullable().optional(),
  labor_items: z.array(laborItemSchema),
  part_items: z.array(partItemSchema),
});

type FormData = z.infer<typeof schema>;

const DEFAULT_HOURLY_RATE = 95;

export default function QuotationFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      customer_id: 0, vehicle_id: null, title: '', description: '', valid_until: '',
      labor_items: [{ description: '', hours: 1, hourly_rate: DEFAULT_HOURLY_RATE }],
      part_items: [],
    },
  });

  const laborFields = useFieldArray({ control: form.control, name: 'labor_items' });
  const partFields = useFieldArray({ control: form.control, name: 'part_items' });
  const watchedCustomerId = form.watch('customer_id');
  const watchedLaborItems = form.watch('labor_items');
  const watchedPartItems = form.watch('part_items');

  // Totals
  const totalLabor = watchedLaborItems.reduce((s, i) => s + (i.hours || 0) * (i.hourly_rate || 0), 0);
  const totalParts = watchedPartItems.reduce((s, i) => s + (i.quantity || 0) * (i.unit_price || 0) * (1 - (i.discount_percent || 0) / 100), 0);
  const totalNet = totalLabor + totalParts;
  const totalTax = totalNet * 0.19;
  const totalGross = totalNet + totalTax;

  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } }).then((r) => setCustomers(r.data.data ?? [])).catch(() => {});
    api.get('/parts', { params: { per_page: 200, is_active: true } }).then((r) => setParts(r.data.data ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!watchedCustomerId || watchedCustomerId === 0) { setVehicles([]); return; }
    setLoadingVehicles(true);
    api.get('/vehicles', { params: { customer_id: watchedCustomerId, per_page: 100 } })
      .then((r) => setVehicles(r.data.data ?? []))
      .finally(() => setLoadingVehicles(false));
  }, [watchedCustomerId]);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/quotations/${id}`)
      .then((r) => {
        const q = r.data.quotation;
        form.reset({
          customer_id: q.customer_id,
          vehicle_id: q.vehicle_id ?? null,
          title: q.title,
          description: q.description ?? '',
          valid_until: q.valid_until?.slice(0, 10) ?? '',
          labor_items: q.labor_items?.map((i: any) => ({
            description: i.description,
            hours: Number(i.hours),
            hourly_rate: Number(i.hourly_rate),
          })) ?? [],
          part_items: q.part_items?.map((i: any) => ({
            part_id: i.part_id ?? null,
            description: i.description,
            quantity: Number(i.quantity),
            unit_price: Number(i.unit_price),
            discount_percent: Number(i.discount_percent) || 0,
          })) ?? [],
        });
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id, isEdit, form]);

  const fillPartFromCatalog = (index: number, partId: number) => {
    const part = parts.find((p) => p.id === partId);
    if (!part) return;
    form.setValue(`part_items.${index}.part_id`, part.id);
    form.setValue(`part_items.${index}.description`, part.name);
    form.setValue(`part_items.${index}.unit_price`, Number(part.selling_price));
    form.setValue(`part_items.${index}.quantity`, 1);
  };

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = { ...data, vehicle_id: data.vehicle_id || null, valid_until: data.valid_until || null };
    try {
      if (isEdit) {
        await api.put(`/quotations/${id}`, payload);
        toast.success('KV aktualisiert.');
      } else {
        await api.post('/quotations', payload);
        toast.success('KV erstellt.');
      }
      navigate('/kostenvoranschlaege');
    } catch (err: any) {
      if (err.response?.status === 422) {
        const errs = err.response.data.errors ?? {};
        const first = Object.values(errs)[0] as string[];
        toast.error(first?.[0] ?? 'Validierungsfehler.');
      } else {
        toast.error('Fehler beim Speichern.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/kostenvoranschlaege')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'KV bearbeiten' : 'Neuer Kostenvoranschlag'}</h1>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {/* Stammdaten */}
          <Card>
            <CardHeader><CardTitle>Stammdaten</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="customer_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kunde *</FormLabel>
                    <Select onValueChange={(v) => { field.onChange(Number(v)); form.setValue('vehicle_id', null); }}
                      value={field.value && field.value !== 0 ? String(field.value) : ''}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Kunde..." /></SelectTrigger></FormControl>
                      <SelectContent>
                        {customers.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.company_name || `${c.first_name} ${c.last_name}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="vehicle_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fahrzeug</FormLabel>
                    <Select onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))}
                      value={field.value != null ? String(field.value) : 'none'}
                      disabled={!watchedCustomerId || loadingVehicles}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Fahrzeug..." /></SelectTrigger></FormControl>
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
                )} />
              </div>
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Titel *</FormLabel>
                  <FormControl><Input placeholder="z.B. Inspektion + Ölwechsel" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="valid_until" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gültig bis</FormLabel>
                    <FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notizen</FormLabel>
                  <FormControl><Textarea rows={2} {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          {/* Arbeitsleistungen */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Arbeitsleistungen</CardTitle>
              <Button type="button" variant="outline" size="sm"
                onClick={() => laborFields.append({ description: '', hours: 1, hourly_rate: DEFAULT_HOURLY_RATE })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Zeile
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Beschreibung</TableHead>
                    <TableHead className="w-24">Stunden</TableHead>
                    <TableHead className="w-28">Std.-Satz (€)</TableHead>
                    <TableHead className="w-28 text-right">Gesamt</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {laborFields.fields.map((f, i) => (
                    <TableRow key={f.id}>
                      <TableCell>
                        <Input placeholder="Beschreibung..." {...form.register(`labor_items.${i}.description`)} />
                      </TableCell>
                      <TableCell>
                        <Input type="number" step="0.5" min="0"
                          onChange={(e) => form.setValue(`labor_items.${i}.hours`, e.target.value === '' ? 0 : Number(e.target.value))}
                          value={form.watch(`labor_items.${i}.hours`)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input type="number" step="0.01" min="0"
                          onChange={(e) => form.setValue(`labor_items.${i}.hourly_rate`, e.target.value === '' ? 0 : Number(e.target.value))}
                          value={form.watch(`labor_items.${i}.hourly_rate`)}
                        />
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {((form.watch(`labor_items.${i}.hours`) || 0) * (form.watch(`labor_items.${i}.hourly_rate`) || 0)).toFixed(2)} €
                      </TableCell>
                      <TableCell>
                        <Button type="button" variant="ghost" size="icon"
                          className="text-destructive" onClick={() => laborFields.remove(i)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {laborFields.fields.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-4">Keine Positionen</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Teile */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Ersatzteile / Material</CardTitle>
              <Button type="button" variant="outline" size="sm"
                onClick={() => partFields.append({ part_id: null, description: '', quantity: 1, unit_price: 0, discount_percent: 0 })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Zeile
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Aus Katalog</TableHead>
                    <TableHead>Beschreibung</TableHead>
                    <TableHead className="w-20">Menge</TableHead>
                    <TableHead className="w-28">EP (€)</TableHead>
                    <TableHead className="w-20">Rabatt %</TableHead>
                    <TableHead className="w-28 text-right">Gesamt</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {partFields.fields.map((f, i) => {
                    const qty = form.watch(`part_items.${i}.quantity`) || 0;
                    const ep  = form.watch(`part_items.${i}.unit_price`) || 0;
                    const dis = form.watch(`part_items.${i}.discount_percent`) || 0;
                    const total = qty * ep * (1 - dis / 100);
                    return (
                      <TableRow key={f.id}>
                        <TableCell className="min-w-[160px]">
                          <Select onValueChange={(v) => v !== 'none' && fillPartFromCatalog(i, Number(v))} defaultValue="none">
                            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Katalog..." /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">— Katalog —</SelectItem>
                              {parts.map((p) => (
                                <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input placeholder="Bezeichnung..." {...form.register(`part_items.${i}.description`)} />
                        </TableCell>
                        <TableCell>
                          <Input type="number" step="0.01" min="0"
                            onChange={(e) => form.setValue(`part_items.${i}.quantity`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`part_items.${i}.quantity`)}
                          />
                        </TableCell>
                        <TableCell>
                          <Input type="number" step="0.01" min="0"
                            onChange={(e) => form.setValue(`part_items.${i}.unit_price`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`part_items.${i}.unit_price`)}
                          />
                        </TableCell>
                        <TableCell>
                          <Input type="number" step="1" min="0" max="100"
                            onChange={(e) => form.setValue(`part_items.${i}.discount_percent`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`part_items.${i}.discount_percent`)}
                          />
                        </TableCell>
                        <TableCell className="text-right font-semibold">{total.toFixed(2)} €</TableCell>
                        <TableCell>
                          <Button type="button" variant="ghost" size="icon"
                            className="text-destructive" onClick={() => partFields.remove(i)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {partFields.fields.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-4">Keine Positionen</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Totals */}
          <Card>
            <CardContent className="p-5">
              <div className="flex flex-col items-end gap-1 text-sm">
                <div className="flex justify-between w-56">
                  <span className="text-muted-foreground">Arbeitsleistungen netto:</span>
                  <span className="font-medium">{totalLabor.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-56">
                  <span className="text-muted-foreground">Materialkosten netto:</span>
                  <span className="font-medium">{totalParts.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-56 border-t pt-1 mt-1">
                  <span className="text-muted-foreground">Netto gesamt:</span>
                  <span className="font-semibold">{totalNet.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-56">
                  <span className="text-muted-foreground">MwSt. 19%:</span>
                  <span>{totalTax.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-56 border-t pt-1 mt-1 text-base">
                  <span className="font-bold">Brutto gesamt:</span>
                  <span className="font-bold text-primary">{totalGross.toFixed(2)} €</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isEdit ? 'Aktualisieren' : 'KV erstellen'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/kostenvoranschlaege')}>
              Abbrechen
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
