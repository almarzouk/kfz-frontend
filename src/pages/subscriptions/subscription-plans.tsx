import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Loader2, Plus, Pencil, Trash2, Droplets, Disc3, Layers, CheckCircle2, X,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { SubscriptionPlan } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const TYPE_MAP = {
  waschen:       { label: 'Autowäsche',    icon: Droplets, color: 'text-blue-600',   bg: 'bg-blue-100' },
  reifenwechsel: { label: 'Reifenwechsel', icon: Disc3,    color: 'text-orange-600', bg: 'bg-orange-100' },
  kombi:         { label: 'Kombi-Paket',   icon: Layers,   color: 'text-violet-600', bg: 'bg-violet-100' },
};

const INTERVAL_LABELS: Record<string, string> = {
  monthly: 'Monatlich', quarterly: 'Vierteljährlich', annual: 'Jährlich',
};

const emptyForm = {
  name: '', type: 'waschen', interval: 'monthly',
  price: '', description: '', max_uses_per_interval: '1',
  features: [] as string[], is_active: true, sort_order: '0', includes_tire_storage: false,
};

export default function SubscriptionPlansPage() {
  const { user } = useAuthStore();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editPlan, setEditPlan] = useState<SubscriptionPlan | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [newFeature, setNewFeature] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const canCreate = hasPermission(user?.permissions, 'abonnements', 'erstellen');
  const canEdit = hasPermission(user?.permissions, 'abonnements', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'abonnements', 'loeschen');

  const fetchPlans = () => {
    setLoading(true);
    api.get('/subscription-plans')
      .then((r) => setPlans(r.data.plans ?? []))
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPlans(); }, []);

  const openCreate = () => {
    if (!canCreate) return;
    setEditPlan(null);
    setForm({ ...emptyForm });
    setErrors({});
    setDialogOpen(true);
  };

  const openEdit = (plan: SubscriptionPlan) => {
    if (!canEdit) return;
    setEditPlan(plan);
    setForm({
      name: plan.name,
      type: plan.type,
      interval: plan.interval,
      price: String(plan.price),
      description: plan.description ?? '',
      max_uses_per_interval: String(plan.max_uses_per_interval),
      features: plan.features ?? [],
      is_active: plan.is_active,
      includes_tire_storage: plan.includes_tire_storage ?? false,
      sort_order: String(plan.sort_order),
    });
    setErrors({});
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setErrors({});
    const payload = {
      name: form.name,
      type: form.type,
      interval: form.interval,
      price: parseFloat(form.price),
      description: form.description || null,
      features: form.features,
      max_uses_per_interval: parseInt(form.max_uses_per_interval),
      is_active: form.is_active,
      includes_tire_storage: form.includes_tire_storage,
      sort_order: parseInt(form.sort_order) || 0,
    };
    try {
      if (editPlan) {
        await api.put(`/subscription-plans/${editPlan.id}`, payload);
        toast.success('Paket aktualisiert.');
      } else {
        await api.post('/subscription-plans', payload);
        toast.success('Paket erstellt.');
      }
      setDialogOpen(false);
      fetchPlans();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { errors?: Record<string, string[]> } } };
      if (e?.response?.data?.errors) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(e.response.data.errors)) {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        }
        setErrors(mapped);
      } else { toast.error('Fehler beim Speichern.'); }
    } finally { setSaving(false); }
  };

  const handleDelete = async (plan: SubscriptionPlan) => {
    if (!canDelete) return;
    if (!confirm(`Paket "${plan.name}" wirklich löschen?`)) return;
    try {
      await api.delete(`/subscription-plans/${plan.id}`);
      toast.success('Paket gelöscht.');
      fetchPlans();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e?.response?.data?.message ?? 'Fehler.');
    }
  };

  const addFeature = () => {
    if (!newFeature.trim()) return;
    setForm((f) => ({ ...f, features: [...f.features, newFeature.trim()] }));
    setNewFeature('');
  };

  const removeFeature = (i: number) => {
    setForm((f) => ({ ...f, features: f.features.filter((_, idx) => idx !== i) }));
  };

  const grouped = {
    waschen:       plans.filter((p) => p.type === 'waschen'),
    reifenwechsel: plans.filter((p) => p.type === 'reifenwechsel'),
    kombi:         plans.filter((p) => p.type === 'kombi'),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Abo-Pakete</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Pakete für Autowäsche und Reifenwechsel verwalten</p>
        </div>
        {canCreate && (
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Neues Paket
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="space-y-8">
          {(Object.entries(grouped) as [keyof typeof TYPE_MAP, SubscriptionPlan[]][]).map(([type, typePlans]) => {
            const typeInfo = TYPE_MAP[type];
            const Icon = typeInfo.icon;
            return (
              <div key={type}>
                <div className="flex items-center gap-2 mb-4">
                  <div className={`rounded-xl p-2 ${typeInfo.bg}`}>
                    <Icon className={`h-4 w-4 ${typeInfo.color}`} />
                  </div>
                  <h2 className="font-semibold">{typeInfo.label}</h2>
                  <span className="text-xs text-muted-foreground ml-1">({typePlans.length} Pakete)</span>
                </div>

                {typePlans.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-8 text-center">
                    <p className="text-sm text-muted-foreground">Noch keine Pakete für {typeInfo.label}.</p>
                    {canCreate && (
                      <Button size="sm" variant="outline" className="mt-3" onClick={openCreate}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" /> Paket erstellen
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {typePlans.map((plan) => (
                      <Card key={plan.id} className={`relative ${!plan.is_active ? 'opacity-60' : ''}`}>
                        {!plan.is_active && (
                          <div className="absolute top-2 right-2">
                            <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full border">Inaktiv</span>
                          </div>
                        )}
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base">{plan.name}</CardTitle>
                          <p className="text-xs text-muted-foreground">{INTERVAL_LABELS[plan.interval]} · max. {plan.max_uses_per_interval}× Nutzung</p>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <p className="text-2xl font-bold text-primary">
                            {plan.price.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}
                          </p>
                          {plan.description && <p className="text-xs text-muted-foreground">{plan.description}</p>}
                          {plan.features && plan.features.length > 0 && (
                            <ul className="space-y-1">
                              {plan.features.map((f, i) => (
                                <li key={i} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" /> {f}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="flex gap-2 pt-1">
                            {canEdit && (
                              <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(plan)}>
                                <Pencil className="mr-1.5 h-3.5 w-3.5" /> Bearbeiten
                              </Button>
                            )}
                            {canDelete && (
                              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(plan)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editPlan ? 'Paket bearbeiten' : 'Neues Paket erstellen'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Paketname</Label>
              <Input
                placeholder="z.B. Basic Waschabo"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Typ</Label>
                <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v ?? '' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TYPE_MAP).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Intervall</Label>
                <Select value={form.interval} onValueChange={(v) => setForm((f) => ({ ...f, interval: v ?? '' }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(INTERVAL_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Preis (€)</Label>
                <Input
                  type="number" min="0" step="0.5"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                />
                {errors.price && <p className="text-xs text-destructive">{errors.price}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Max. Nutzungen</Label>
                <Input
                  type="number" min="1"
                  value={form.max_uses_per_interval}
                  onChange={(e) => setForm((f) => ({ ...f, max_uses_per_interval: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Beschreibung (optional)</Label>
              <Textarea
                placeholder="Kurze Paketbeschreibung..."
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Features / Leistungen</Label>
              {form.features.map((feat, i) => (
                <div key={i} className="flex items-center gap-2 text-sm bg-muted/40 rounded-lg px-3 py-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="flex-1">{feat}</span>
                  <button type="button" onClick={() => removeFeature(i)}>
                    <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  placeholder="z.B. Innenreinigung inklusive"
                  value={newFeature}
                  onChange={(e) => setNewFeature(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addFeature(); } }}
                />
                <Button type="button" variant="outline" size="sm" onClick={addFeature}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="is_active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                className="h-4 w-4"
              />
              <Label htmlFor="is_active" className="cursor-pointer">Paket aktiv (buchbar)</Label>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="includes_tire_storage"
                type="checkbox"
                checked={(form as any).includes_tire_storage}
                onChange={(e) => setForm((f) => ({ ...f, includes_tire_storage: e.target.checked }))}
                className="h-4 w-4"
              />
              <Label htmlFor="includes_tire_storage" className="cursor-pointer">Reifenlagerung inkludiert</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Abbrechen</Button>
            <Button onClick={handleSave} disabled={saving || !form.name || !form.price}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editPlan ? 'Speichern' : 'Erstellen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
