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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from '@/components/ui/form';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { ArrowLeft, Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Customer, Order } from '@/types';

const itemSchema = z.object({
  type: z.enum(['labor', 'part', 'other']),
  description: z.string().min(1, 'Pflichtfeld'),
  quantity: z.number().min(0),
  unit: z.string().default('stueck'),
  unit_price: z.number().min(0),
  tax_rate: z.number().min(0).max(100),
  discount_percent: z.number().min(0).max(100),
});

const schema = z.object({
  customer_id: z.number().min(1, 'Pflichtfeld'),
  order_id: z.number().nullable().optional(),
  type: z.enum(['abschlussrechnung', 'teilrechnung', 'gutschrift', 'storno']),
  invoice_date: z.string().min(1, 'Pflichtfeld'),
  due_date: z.string().min(1, 'Pflichtfeld'),
  payment_terms: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  footer_text: z.string().nullable().optional(),
  items: z.array(itemSchema).min(1, 'Mindestens eine Position'),
});

type FormData = z.infer<typeof schema>;

export default function InvoiceFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      customer_id: 0, order_id: null, type: 'abschlussrechnung',
      invoice_date: today, due_date: in30Days,
      payment_terms: 'Zahlbar innerhalb von 30 Tagen',
      notes: '', footer_text: '',
      items: [{ type: 'other', description: '', quantity: 1, unit: 'stueck', unit_price: 0, tax_rate: 19, discount_percent: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' });
  const watchedItems = form.watch('items');

  const totalNet = watchedItems.reduce((s, i) => {
    const disc = i.discount_percent || 0;
    return s + (i.quantity || 0) * (i.unit_price || 0) * (1 - disc / 100);
  }, 0);
  const totalTax = watchedItems.reduce((s, i) => {
    const disc = i.discount_percent || 0;
    const net = (i.quantity || 0) * (i.unit_price || 0) * (1 - disc / 100);
    return s + net * ((i.tax_rate || 0) / 100);
  }, 0);
  const totalGross = totalNet + totalTax;

  useEffect(() => {
    api.get('/customers', { params: { per_page: 200 } }).then((r) => setCustomers(r.data.data ?? [])).catch(() => {});
    api.get('/orders', { params: { per_page: 200 } }).then((r) => setOrders(r.data.data ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/invoices/${id}`)
      .then((r) => {
        const inv = r.data.invoice;
        form.reset({
          customer_id: inv.customer_id,
          order_id: inv.order_id ?? null,
          type: inv.type,
          invoice_date: inv.invoice_date?.slice(0, 10) ?? today,
          due_date: inv.due_date?.slice(0, 10) ?? in30Days,
          payment_terms: inv.payment_terms ?? '',
          notes: inv.notes ?? '',
          footer_text: inv.footer_text ?? '',
          items: (inv.items ?? []).map((it: any) => ({
            type: it.type ?? 'other',
            description: it.description,
            quantity: Number(it.quantity),
            unit: it.unit ?? 'stueck',
            unit_price: Number(it.unit_price),
            tax_rate: Number(it.tax_rate),
            discount_percent: Number(it.discount_percent) || 0,
          })),
        });
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id, isEdit, form]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = { ...data, order_id: data.order_id || null };
    try {
      if (isEdit) {
        await api.put(`/invoices/${id}`, payload);
        toast.success('Rechnung aktualisiert.');
      } else {
        await api.post('/invoices', payload);
        toast.success('Rechnung erstellt.');
      }
      navigate('/rechnungen');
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
        <Button variant="ghost" size="icon" onClick={() => navigate('/rechnungen')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Rechnung bearbeiten' : 'Neue Rechnung'}</h1>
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
                    <Select onValueChange={(v) => field.onChange(Number(v))}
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
                <FormField control={form.control} name="order_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Auftrag</FormLabel>
                    <Select onValueChange={(v) => field.onChange(v === 'none' ? null : Number(v))}
                      value={field.value != null ? String(field.value) : 'none'}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="none">Kein Auftrag</SelectItem>
                        {orders.map((o) => (
                          <SelectItem key={o.id} value={String(o.id)}>{o.order_number} – {o.title}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rechnungstyp *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="abschlussrechnung">Abschlussrechnung</SelectItem>
                        <SelectItem value="teilrechnung">Teilrechnung</SelectItem>
                        <SelectItem value="gutschrift">Gutschrift</SelectItem>
                        <SelectItem value="storno">Stornorechnung</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="payment_terms" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Zahlungsbedingungen</FormLabel>
                    <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="invoice_date" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Datum *</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="due_date" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fälligkeit *</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notizen</FormLabel>
                  <FormControl><Textarea rows={2} {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          {/* Positionen */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Positionen</CardTitle>
              <Button type="button" variant="outline" size="sm"
                onClick={() => append({ type: 'other', description: '', quantity: 1, unit: 'stueck', unit_price: 0, tax_rate: 19, discount_percent: 0 })}>
                <Plus className="mr-1 h-3.5 w-3.5" /> Position
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Typ</TableHead>
                    <TableHead>Beschreibung</TableHead>
                    <TableHead className="w-20">Menge</TableHead>
                    <TableHead className="w-28">EP (€)</TableHead>
                    <TableHead className="w-20">MwSt %</TableHead>
                    <TableHead className="w-20">Rbt %</TableHead>
                    <TableHead className="w-28 text-right">Brutto</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((f, i) => {
                    const qty  = form.watch(`items.${i}.quantity`) || 0;
                    const ep   = form.watch(`items.${i}.unit_price`) || 0;
                    const tax  = form.watch(`items.${i}.tax_rate`) || 0;
                    const dis  = form.watch(`items.${i}.discount_percent`) || 0;
                    const net  = qty * ep * (1 - dis / 100);
                    const grs  = net * (1 + tax / 100);
                    return (
                      <TableRow key={f.id}>
                        <TableCell>
                          <Select
                            onValueChange={(v) => form.setValue(`items.${i}.type`, v as any)}
                            value={form.watch(`items.${i}.type`)}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="labor">Arbeit</SelectItem>
                              <SelectItem value="part">Teil</SelectItem>
                              <SelectItem value="other">Sonstiges</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input className="h-8" placeholder="Beschreibung..." {...form.register(`items.${i}.description`)} />
                        </TableCell>
                        <TableCell>
                          <Input className="h-8" type="number" step="0.01" min="0"
                            onChange={(e) => form.setValue(`items.${i}.quantity`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`items.${i}.quantity`)} />
                        </TableCell>
                        <TableCell>
                          <Input className="h-8" type="number" step="0.01" min="0"
                            onChange={(e) => form.setValue(`items.${i}.unit_price`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`items.${i}.unit_price`)} />
                        </TableCell>
                        <TableCell>
                          <Input className="h-8" type="number" step="1" min="0" max="100"
                            onChange={(e) => form.setValue(`items.${i}.tax_rate`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`items.${i}.tax_rate`)} />
                        </TableCell>
                        <TableCell>
                          <Input className="h-8" type="number" step="1" min="0" max="100"
                            onChange={(e) => form.setValue(`items.${i}.discount_percent`, e.target.value === '' ? 0 : Number(e.target.value))}
                            value={form.watch(`items.${i}.discount_percent`)} />
                        </TableCell>
                        <TableCell className="text-right font-semibold text-sm">{grs.toFixed(2)} €</TableCell>
                        <TableCell>
                          <Button type="button" variant="ghost" size="icon"
                            className="text-destructive" onClick={() => remove(i)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Totals */}
          <Card>
            <CardContent className="p-5">
              <div className="flex flex-col items-end gap-1 text-sm">
                <div className="flex justify-between w-64">
                  <span className="text-muted-foreground">Netto:</span>
                  <span>{totalNet.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-64">
                  <span className="text-muted-foreground">MwSt.:</span>
                  <span>{totalTax.toFixed(2)} €</span>
                </div>
                <div className="flex justify-between w-64 border-t pt-1 mt-1 text-base font-bold">
                  <span>Brutto:</span>
                  <span className="text-primary">{totalGross.toFixed(2)} €</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isEdit ? 'Aktualisieren' : 'Rechnung erstellen'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/rechnungen')}>
              Abbrechen
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
