import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const schema = z.object({
  name: z.string().min(1, 'Pflichtfeld'),
  contact_person: z.string().nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal('')),
  phone: z.string().nullable().optional(),
  street: z.string().nullable().optional(),
  zip_code: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  payment_terms: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

type FormData = z.infer<typeof schema>;

export default function SupplierFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [saving, setSaving] = useState(false);
  const [fetching, setFetching] = useState(isEdit);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: { name: '', contact_person: '', email: '', phone: '', street: '', zip_code: '', city: '', country: 'Deutschland', website: '', payment_terms: '', notes: '' },
  });

  useEffect(() => {
    if (isEdit) {
      api.get(`/suppliers/${id}`)
        .then((res) => {
          const s = res.data.data ?? res.data;
          form.reset({ name: s.name ?? '', contact_person: s.contact_person ?? '', email: s.email ?? '', phone: s.phone ?? '', street: s.street ?? '', zip_code: s.zip_code ?? '', city: s.city ?? '', country: s.country ?? 'Deutschland', website: s.website ?? '', payment_terms: s.payment_terms ?? '', notes: s.notes ?? '' });
        })
        .catch(() => toast.error('Lieferant konnte nicht geladen werden.'))
        .finally(() => setFetching(false));
    }
  }, [id, isEdit, form]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    try {
      if (isEdit) {
        await api.put(`/suppliers/${id}`, data);
        toast.success('Lieferant aktualisiert.');
        navigate(`/lieferanten/${id}`);
      } else {
        const res = await api.post('/suppliers', data);
        toast.success('Lieferant erstellt.');
        navigate(`/lieferanten/${res.data.data?.id ?? res.data.id}`);
      }
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler beim Speichern.'); }
    finally { setSaving(false); }
  };

  if (fetching) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Lieferant bearbeiten' : 'Neuer Lieferant'}</h1>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Lieferantendaten</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="name" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="contact_person" render={({ field }) => (<FormItem><FormLabel>Ansprechpartner</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="email" render={({ field }) => (<FormItem><FormLabel>E-Mail</FormLabel><FormControl><Input type="email" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="phone" render={({ field }) => (<FormItem><FormLabel>Telefon</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="website" render={({ field }) => (<FormItem><FormLabel>Website</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="street" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Straße</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="zip_code" render={({ field }) => (<FormItem><FormLabel>PLZ</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="city" render={({ field }) => (<FormItem><FormLabel>Ort</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="payment_terms" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Zahlungsbedingungen</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="notes" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Notizen</FormLabel><FormControl><Textarea rows={3} {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
            </CardContent>
          </Card>
          <div className="flex gap-3">
            <Button type="submit" disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Speichern</Button>
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>Abbrechen</Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
