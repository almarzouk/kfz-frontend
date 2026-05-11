import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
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
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { PartCategory, Supplier } from '@/types';

const schema = z.object({
  article_number:     z.string().min(1, 'Pflichtfeld'),
  oem_number:         z.string().nullable().optional(),
  name:               z.string().min(1, 'Pflichtfeld'),
  description:        z.string().nullable().optional(),
  category_id:        z.number().nullable().optional(),
  manufacturer:       z.string().nullable().optional(),
  supplier_id:        z.number().nullable().optional(),
  purchase_price:     z.number().min(0),
  selling_price:      z.number().min(0),
  stock_quantity:     z.number().int().min(0),
  min_stock_quantity: z.number().int().min(0),
  reorder_point:      z.number().int().min(0).optional(),
  auto_reorder:       z.boolean().optional(),
  notes:              z.string().nullable().optional(),
  location:           z.string().nullable().optional(),
  unit:               z.enum(['stueck', 'liter', 'meter', 'kg', 'satz']),
  is_active:          z.boolean(),
});

type FormData = z.infer<typeof schema>;

export default function PartFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [categories, setCategories] = useState<PartCategory[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      article_number: '', oem_number: '', name: '', description: '',
      category_id: null, manufacturer: '', supplier_id: null,
      purchase_price: 0, selling_price: 0, stock_quantity: 0, min_stock_quantity: 0,
      reorder_point: 0, auto_reorder: false, notes: '',
      location: '', unit: 'stueck', is_active: true,
    },
  });

  useEffect(() => {
    api.get('/part-categories').then((r) => setCategories(r.data.data ?? [])).catch(() => {});
    api.get('/suppliers').then((r) => setSuppliers(r.data.data ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/parts/${id}`)
      .then((r) => {
        const p = r.data.part;
        form.reset({
          article_number: p.article_number ?? '',
          oem_number: p.oem_number ?? '',
          name: p.name ?? '',
          description: p.description ?? '',
          category_id: p.category_id ?? null,
          manufacturer: p.manufacturer ?? '',
          supplier_id: p.supplier_id ?? null,
          purchase_price: Number(p.purchase_price) || 0,
          selling_price: Number(p.selling_price) || 0,
          stock_quantity: p.stock_quantity ?? 0,
          min_stock_quantity: p.min_stock_quantity ?? 0,
          reorder_point: p.reorder_point ?? 0,
          auto_reorder: p.auto_reorder ?? false,
          notes: p.notes ?? '',
          location: p.location ?? '',
          unit: p.unit ?? 'stueck',
          is_active: p.is_active ?? true,
        });
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id, isEdit, form]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, v === '' ? null : v])
    );
    try {
      if (isEdit) {
        await api.put(`/parts/${id}`, payload);
        toast.success('Ersatzteil aktualisiert.');
      } else {
        await api.post('/parts', payload);
        toast.success('Ersatzteil erstellt.');
      }
      navigate('/ersatzteile');
    } catch (err: any) {
      if (err.response?.status === 422) {
        const errs = err.response.data.errors ?? {};
        const first = Object.values(errs)[0] as string[];
        toast.error(first?.[0] ?? 'Validierungsfehler.');
        Object.entries(errs).forEach(([field, msgs]) =>
          form.setError(field as keyof FormData, { message: (msgs as string[])[0] })
        );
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

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/ersatzteile')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'Ersatzteil bearbeiten' : 'Neues Ersatzteil'}</h1>
          <p className="text-muted-foreground text-sm">Alle Felder mit * sind Pflichtfelder.</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <Card>
            <CardHeader><CardTitle>Stammdaten</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="article_number" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Artikelnummer *</FormLabel>
                    <FormControl><Input placeholder="ART-001" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="oem_number" render={({ field }) => (
                  <FormItem>
                    <FormLabel>OEM-Nummer</FormLabel>
                    <FormControl><Input placeholder="Herstellernummer" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Bezeichnung *</FormLabel>
                  <FormControl><Input placeholder="z.B. Ölfilter 3.0 TDI" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="manufacturer" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hersteller</FormLabel>
                    <FormControl><Input placeholder="z.B. Bosch" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="category_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kategorie</FormLabel>
                    <Select
                      onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))}
                      value={field.value != null ? String(field.value) : 'none'}
                    >
                      <FormControl><SelectTrigger><SelectValue placeholder="Kategorie..." /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="none">Keine</SelectItem>
                        {categories.map((c) => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="supplier_id" render={({ field }) => (
                <FormItem>
                  <FormLabel>Lieferant</FormLabel>
                  <Select
                    onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))}
                    value={field.value != null ? String(field.value) : 'none'}
                  >
                    <FormControl><SelectTrigger><SelectValue placeholder="Lieferant..." /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="none">Kein Lieferant</SelectItem>
                      {suppliers.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem>
                  <FormLabel>Beschreibung</FormLabel>
                  <FormControl><Textarea rows={3} {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Preise & Lager</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="purchase_price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Einkaufspreis (€) *</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0"
                        onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                        value={field.value}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="selling_price" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Verkaufspreis (€) *</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" min="0"
                        onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                        value={field.value}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <FormField control={form.control} name="stock_quantity" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bestand *</FormLabel>
                    <FormControl>
                      <Input type="number" min="0"
                        onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                        value={field.value}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="min_stock_quantity" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mindestbestand *</FormLabel>
                    <FormControl>
                      <Input type="number" min="0"
                        onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                        value={field.value}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="reorder_point" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bestellpunkt</FormLabel>
                    <FormControl>
                      <Input type="number" min="0"
                        onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                        value={field.value ?? 0}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="auto_reorder" render={({ field }) => (
                <FormItem className="flex items-center gap-3">
                  <FormControl>
                    <input type="checkbox" checked={field.value ?? false} onChange={e => field.onChange(e.target.checked)} className="h-4 w-4" />
                  </FormControl>
                  <FormLabel className="!mt-0">Automatisch nachbestellen wenn Bestellpunkt erreicht</FormLabel>
                </FormItem>
              )} />
              <FormField control={form.control} name="unit" render={({ field }) => (
                <FormItem>
                  <FormLabel>Einheit *</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="stueck">Stück</SelectItem>
                      <SelectItem value="liter">Liter</SelectItem>
                      <SelectItem value="meter">Meter</SelectItem>
                      <SelectItem value="kg">kg</SelectItem>
                      <SelectItem value="satz">Satz</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="location" render={({ field }) => (
                <FormItem>
                  <FormLabel>Lagerort</FormLabel>
                  <FormControl><Input placeholder="z.B. Regal A3" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Interne Notizen</FormLabel>
                  <FormControl><Textarea rows={2} placeholder="Notizen zum Lagerteil..." {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isEdit ? 'Aktualisieren' : 'Speichern'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/ersatzteile')}>
              Abbrechen
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
