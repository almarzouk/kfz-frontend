import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Loader2, ArrowLeft, Save, Droplets, Disc3, Layers } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { SubscriptionPlan, Customer, Vehicle } from '@/types';

const INTERVAL_LABELS: Record<string, string> = {
  monthly: 'Monatlich', quarterly: 'Vierteljährlich', annual: 'Jährlich',
};

const TYPE_MAP = {
  waschen:       { label: 'Autowäsche',    icon: Droplets },
  reifenwechsel: { label: 'Reifenwechsel', icon: Disc3 },
  kombi:         { label: 'Kombi-Paket',   icon: Layers },
};

export default function SubscriptionFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customerSearch, setCustomerSearch] = useState('');

  const [form, setForm] = useState({
    customer_id: '',
    vehicle_id: '',
    plan_id: '',
    start_date: new Date().toISOString().slice(0, 10),
    price_override: '',
    notes: '',
  });

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);

  useEffect(() => {
    api.get('/subscription-plans').then((r) => setPlans(r.data.plans ?? []));
  }, []);

  useEffect(() => {
    if (customerSearch.length < 2) { setCustomers([]); return; }
    const t = setTimeout(() => {
      api.get('/customers', { params: { search: customerSearch, per_page: 20 } })
        .then((r) => setCustomers(r.data.customers?.data ?? r.data.data ?? []));
    }, 300);
    return () => clearTimeout(t);
  }, [customerSearch]);

  useEffect(() => {
    if (!form.customer_id) { setVehicles([]); return; }
    api.get('/vehicles', { params: { customer_id: form.customer_id, per_page: 50 } })
      .then((r) => setVehicles(r.data.vehicles?.data ?? r.data.data ?? []));
  }, [form.customer_id]);

  useEffect(() => {
    const plan = plans.find((p) => String(p.id) === form.plan_id) ?? null;
    setSelectedPlan(plan);
  }, [form.plan_id, plans]);

  useEffect(() => {
    if (!isEdit) return;
    setLoading(true);
    api.get(`/subscriptions/${id}`)
      .then((r) => {
        const s = r.data.subscription;
        setForm({
          customer_id: String(s.customer_id),
          vehicle_id: s.vehicle_id ? String(s.vehicle_id) : '',
          plan_id: String(s.plan_id),
          start_date: s.start_date?.slice(0, 10) ?? '',
          price_override: s.price_override != null ? String(s.price_override) : '',
          notes: s.notes ?? '',
        });
        if (s.customer) setCustomerSearch(`${s.customer.first_name} ${s.customer.last_name}`);
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const set = (key: keyof typeof form) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setErrors((prev) => { const n = { ...prev }; delete n[key]; return n; });
  };

  const handleSave = async () => {
    setSaving(true);
    setErrors({});
    const payload: Record<string, string | number | null> = {
      customer_id: parseInt(form.customer_id),
      vehicle_id: form.vehicle_id ? parseInt(form.vehicle_id) : null,
      plan_id: parseInt(form.plan_id),
      start_date: form.start_date,
      price_override: form.price_override !== '' ? parseFloat(form.price_override) : null,
      notes: form.notes || null,
    };
    try {
      if (isEdit) {
        await api.put(`/subscriptions/${id}`, payload);
        toast.success('Abonnement gespeichert.');
      } else {
        await api.post('/subscriptions', payload);
        toast.success('Abonnement erstellt.');
      }
      navigate('/abonnements');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { errors?: Record<string, string[]> } } };
      if (e?.response?.data?.errors) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(e.response.data.errors)) {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        }
        setErrors(mapped);
      } else {
        toast.error('Fehler beim Speichern.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/abonnements')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? 'Abonnement bearbeiten' : 'Neues Abonnement'}</h1>
          <p className="text-sm text-muted-foreground">Abo für Autowäsche oder Reifenwechsel anlegen</p>
        </div>
      </div>

      {/* Plan Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Paket auswählen</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {plans.filter((p) => p.is_active).map((plan) => {
              const typeInfo = TYPE_MAP[plan.type];
              const Icon = typeInfo?.icon ?? Droplets;
              const isSelected = form.plan_id === String(plan.id);
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, plan_id: String(plan.id) }))}
                  className={`rounded-xl border-2 p-4 text-left transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="h-4 w-4 text-primary" />
                    <span className="font-semibold text-sm">{plan.name}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">{typeInfo?.label} · {INTERVAL_LABELS[plan.interval]}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{plan.max_uses_per_interval}× pro Zeitraum</span>
                    <span className="font-bold text-primary">
                      {plan.price.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
                    </span>
                  </div>
                  {plan.features && plan.features.length > 0 && (
                    <ul className="mt-2 space-y-0.5">
                      {plan.features.map((f, i) => (
                        <li key={i} className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <svg className="w-3 h-3 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg> {f}
                        </li>
                      ))}
                    </ul>
                  )}
                </button>
              );
            })}
          </div>
          {errors.plan_id && <p className="text-xs text-destructive mt-2">{errors.plan_id}</p>}
        </CardContent>
      </Card>

      {/* Customer & Vehicle */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kunde & Fahrzeug</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Kunde suchen</Label>
            <Input
              placeholder="Name eingeben..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            {customers.length > 0 && !form.customer_id && (
              <div className="border rounded-lg divide-y max-h-40 overflow-y-auto">
                {customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm hover:bg-accent"
                    onClick={() => {
                      setForm((f) => ({ ...f, customer_id: String(c.id), vehicle_id: '' }));
                      setCustomerSearch(`${c.first_name} ${c.last_name}`);
                      setCustomers([]);
                    }}
                  >
                    {c.first_name} {c.last_name}
                    {c.customer_number && <span className="ml-2 text-muted-foreground text-xs">{c.customer_number}</span>}
                  </button>
                ))}
              </div>
            )}
            {errors.customer_id && <p className="text-xs text-destructive">{errors.customer_id}</p>}
          </div>

          {vehicles.length > 0 && (
            <div className="space-y-1.5">
              <Label>Fahrzeug (optional)</Label>
              <Select value={form.vehicle_id} onValueChange={(v) => setForm((f) => ({ ...f, vehicle_id: v ?? '' }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Kein Fahrzeug" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Kein Fahrzeug</SelectItem>
                  {vehicles.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      {v.license_plate} – {v.brand} {v.model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dates & Price */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Laufzeit & Preis</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="start_date">Startdatum</Label>
            <Input id="start_date" type="date" value={form.start_date} onChange={set('start_date')} />
            {selectedPlan && (
              <p className="text-xs text-muted-foreground">
                Läuft {INTERVAL_LABELS[selectedPlan.interval].toLowerCase()} ab – endet automatisch nach einem Zeitraum.
              </p>
            )}
            {errors.start_date && <p className="text-xs text-destructive">{errors.start_date}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="price_override">Sonderpreis (€) <span className="text-muted-foreground font-normal">– leer lassen für Standardpreis</span></Label>
            <Input
              id="price_override"
              type="number"
              min="0"
              step="0.01"
              placeholder={selectedPlan ? `Standard: ${selectedPlan.price.toFixed(2)} €` : ''}
              value={form.price_override}
              onChange={set('price_override')}
            />
            {errors.price_override && <p className="text-xs text-destructive">{errors.price_override}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notes">Notizen</Label>
            <Textarea id="notes" placeholder="Interne Anmerkungen..." value={form.notes} onChange={set('notes')} rows={3} />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => navigate('/abonnements')}>Abbrechen</Button>
        <Button onClick={handleSave} disabled={saving || !form.plan_id || !form.customer_id}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          {isEdit ? 'Speichern' : 'Abonnement erstellen'}
        </Button>
      </div>
    </div>
  );
}
