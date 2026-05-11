import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Check, X, Pencil, Package, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface Plan {
  id: number; name: string; label: string; slug: string;
  price_monthly: number; price_yearly: number;
  max_users: number; max_customers: number; max_vehicles: number;
  max_orders_per_month: number; storage_gb: number;
  features: string[]; is_active: boolean; sort_order: number;
}

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<Plan>>({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    api.get('/super-admin/plans').then(r => setPlans(r.data.plans)).catch(console.error);
  };

  useEffect(() => { load(); }, []);

  const startEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setEditData({
      label: plan.label,
      price_monthly: plan.price_monthly,
      price_yearly: plan.price_yearly,
      max_users: plan.max_users,
      max_customers: plan.max_customers,
      max_orders_per_month: plan.max_orders_per_month,
      storage_gb: plan.storage_gb,
      is_active: plan.is_active,
    });
  };

  const save = async (id: number) => {
    setSaving(true);
    try {
      await api.put(`/super-admin/plans/${id}`, editData);
      toast.success('Tarif aktualisiert.');
      setEditingId(null);
      load();
    } catch {
      toast.error('Fehler beim Aktualisieren.');
    } finally {
      setSaving(false);
    }
  };

  const formatLimit = (val: number) => val === -1 ? '∞' : val.toLocaleString();

  return (
    <div className="p-6 space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Package className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Plattform-Verwaltung</span>
            </div>
            <h1 className="text-2xl font-black">Tarife</h1>
            <p className="text-sm text-white/60 mt-0.5">Preise, Limits und Features der SaaS-Tarife bearbeiten</p>
          </div>
          <Button size="sm" variant="ghost" onClick={load}
            className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Aktualisieren
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map(plan => {
          const isEditing = editingId === plan.id;
          return (
            <Card key={plan.id} className={!plan.is_active ? 'opacity-60' : ''}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base capitalize">{plan.label}</CardTitle>
                  <div className="flex items-center gap-2">
                    {!plan.is_active && <Badge variant="outline" className="text-xs">Inaktiv</Badge>}
                    {isEditing ? (
                      <>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" disabled={saving} onClick={() => save(plan.id)}>
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => setEditingId(null)}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    ) : (
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(plan)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Pricing */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Monthly (€)</label>
                    {isEditing ? (
                      <Input type="number" className="h-8 mt-0.5" value={editData.price_monthly} onChange={e => setEditData(d => ({ ...d, price_monthly: Number(e.target.value) }))} />
                    ) : (
                      <p className="font-semibold text-lg">€{plan.price_monthly}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Yearly (€)</label>
                    {isEditing ? (
                      <Input type="number" className="h-8 mt-0.5" value={editData.price_yearly} onChange={e => setEditData(d => ({ ...d, price_yearly: Number(e.target.value) }))} />
                    ) : (
                      <p className="font-semibold text-lg">€{plan.price_yearly}</p>
                    )}
                  </div>
                </div>

                {/* Limits */}
                <div className="border-t pt-3 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Limits</p>
                  {[
                    { label: 'Benutzer',       field: 'max_users' as const, val: plan.max_users },
                    { label: 'Kunden',         field: 'max_customers' as const, val: plan.max_customers },
                    { label: 'Aufträge/Mon.', field: 'max_orders_per_month' as const, val: plan.max_orders_per_month },
                    { label: 'Speicher (GB)',  field: 'storage_gb' as const, val: plan.storage_gb },
                  ].map(item => (
                    <div key={item.field} className="flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">{item.label}</span>
                      {isEditing ? (
                        <Input
                          type="number" className="h-6 w-20 text-xs text-right"
                          value={editData[item.field]}
                          onChange={e => setEditData(d => ({ ...d, [item.field]: Number(e.target.value) }))}
                        />
                      ) : (
                        <span className="text-sm font-medium">{formatLimit(item.val)}</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Features count */}
                <div className="border-t pt-3">
                  <p className="text-xs text-muted-foreground">{plan.features.length} Features enthalten</p>
                  <div className="flex flex-wrap gap-1 mt-1.5 max-h-20 overflow-hidden">
                    {plan.features.slice(0, 6).map(f => (
                      <span key={f} className="text-xs bg-muted px-1.5 py-0.5 rounded">{f.replace(/_/g, ' ')}</span>
                    ))}
                    {plan.features.length > 6 && (
                      <span className="text-xs text-muted-foreground">+{plan.features.length - 6} weitere</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
