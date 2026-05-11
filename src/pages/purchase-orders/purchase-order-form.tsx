import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Plus, Trash2, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const schema = z.object({
  supplier_id: z.string().min(1, 'Bitte Lieferant auswählen'),
  notes: z.string().optional(),
  ordered_at: z.string().optional(),
  expected_delivery_date: z.string().optional(),
  items: z.array(z.object({
    part_id: z.string().min(1, 'Bitte Teil auswählen'),
    quantity_ordered: z.coerce.number().int().min(1),
    unit_price: z.coerce.number().min(0),
  })).min(1, 'Mindestens ein Artikel erforderlich'),
});

type FormData = z.infer<typeof schema>;

interface Supplier { id: number; name: string }
interface Part { id: number; name: string; part_number?: string; purchase_price?: number }

export default function PurchaseOrderFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [parts, setParts] = useState<Part[]>([]);
  const [saving, setSaving] = useState(false);

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: { items: [{ part_id: '', quantity_ordered: 1, unit_price: 0 }] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  useEffect(() => {
    const load = async () => {
      const [suppR, partsR] = await Promise.all([
        api.get('/suppliers', { params: { per_page: 999 } }),
        api.get('/parts', { params: { per_page: 999 } }),
      ]);
      setSuppliers(suppR.data.data ?? suppR.data.suppliers?.data ?? []);
      setParts(partsR.data.data ?? partsR.data.parts?.data ?? []);

      if (isEdit) {
        const r = await api.get(`/purchase-orders/${id}`);
        const o = r.data.purchase_order;
        setValue('supplier_id', String(o.supplier_id));
        setValue('notes', o.notes ?? '');
        setValue('ordered_at', o.ordered_at?.slice(0, 10) ?? '');
        setValue('expected_delivery_date', o.expected_delivery_date?.slice(0, 10) ?? '');
        setValue('items', o.items.map((i: any) => ({
          part_id: String(i.part_id),
          quantity_ordered: i.quantity_ordered,
          unit_price: Number(i.unit_price),
        })));
      }
    };
    load().catch(console.error);
  }, [id, isEdit, setValue]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    try {
      const payload = {
        ...data,
        supplier_id: Number(data.supplier_id),
        items: data.items.map((i) => ({ ...i, part_id: Number(i.part_id) })),
      };

      if (isEdit) {
        await api.put(`/purchase-orders/${id}`, payload);
        toast.success('Bestellung aktualisiert.');
      } else {
        const r = await api.post('/purchase-orders', payload);
        toast.success('Bestellung erstellt.');
        navigate(`/bestellungen/${r.data.purchase_order.id}`);
        return;
      }
      navigate('/bestellungen');
    } catch (e: any) {
      toast.error(e.response?.data?.message ?? 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const items = watch('items');

  const total = items.reduce((sum, i) => sum + (Number(i.quantity_ordered) * Number(i.unit_price)), 0);
  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">
          {isEdit ? 'Bestellung bearbeiten' : 'Neue Bestellung'}
        </h1>
      </div>

      <Card>
        <CardHeader><CardTitle>Allgemein</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Lieferant *</Label>
            <Select onValueChange={(v) => setValue('supplier_id', v ?? '')} value={watch('supplier_id')}>
              <SelectTrigger><SelectValue placeholder="Lieferant auswählen…" /></SelectTrigger>
              <SelectContent>
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.supplier_id && <p className="text-xs text-destructive">{errors.supplier_id.message}</p>}
          </div>

          <div className="space-y-1">
            <Label>Bestelldatum</Label>
            <Input type="date" {...register('ordered_at')} />
          </div>

          <div className="space-y-1">
            <Label>Erwartetes Lieferdatum</Label>
            <Input type="date" {...register('expected_delivery_date')} />
          </div>

          <div className="space-y-1 md:col-span-2">
            <Label>Notizen</Label>
            <Textarea {...register('notes')} rows={3} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Artikel</CardTitle>
          <Button type="button" variant="outline" size="sm"
            onClick={() => append({ part_id: '', quantity_ordered: 1, unit_price: 0 })}>
            <Plus className="h-4 w-4 mr-1" /> Artikel hinzufügen
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {fields.map((field, index) => (
            <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-5 space-y-1">
                {index === 0 && <Label>Ersatzteil *</Label>}
                <Select onValueChange={(v) => {
                  setValue(`items.${index}.part_id`, v ?? '');
                  const part = parts.find((p) => String(p.id) === v);
                  if (part?.purchase_price) setValue(`items.${index}.unit_price`, part.purchase_price);
                }} value={watch(`items.${index}.part_id`)}>
                  <SelectTrigger><SelectValue placeholder="Teil auswählen…" /></SelectTrigger>
                  <SelectContent>
                    {parts.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} {p.part_number ? `(${p.part_number})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-3 space-y-1">
                {index === 0 && <Label>Menge *</Label>}
                <Input type="number" min={1} {...register(`items.${index}.quantity_ordered`)} />
              </div>
              <div className="col-span-3 space-y-1">
                {index === 0 && <Label>EK-Preis (€) *</Label>}
                <Input type="number" step="0.01" min={0} {...register(`items.${index}.unit_price`)} />
              </div>
              <div className="col-span-1 flex items-end">
                <Button type="button" variant="ghost" size="icon" className="text-destructive"
                  onClick={() => remove(index)} disabled={fields.length === 1}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}

          <div className="flex justify-end pt-2">
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Gesamtbetrag</p>
              <p className="text-2xl font-bold text-primary">{fmt(total)} €</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3 justify-end">
        <Button type="button" variant="outline" onClick={() => navigate(-1)}>Abbrechen</Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          {isEdit ? 'Speichern' : 'Bestellung erstellen'}
        </Button>
      </div>
    </form>
  );
}
