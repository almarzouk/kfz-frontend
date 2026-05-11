import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, ArrowLeft, PauseCircle, PlayCircle, CreditCard, Check } from 'lucide-react';
import { toast } from 'sonner';

interface Plan { id: number; label: string; name: string; price_monthly: number; price_yearly: number; }
interface Tenant {
  id: number; name: string; slug: string; email: string; phone?: string;
  status: string; created_at: string; trial_ends_at?: string;
  active_subscription?: {
    id: number; status: string; billing_cycle: string; price: number;
    starts_at: string; ends_at: string | null;
    saas_plan: Plan;
  };
  subscriptions?: { id: number; status: string; saas_plan: Plan; starts_at: string; ends_at: string | null; }[];
}

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  trial: 'bg-amber-100 text-amber-800',
  suspended: 'bg-red-100 text-red-800',
  cancelled: 'bg-gray-100 text-gray-600',
};

export default function AdminTenantDetailPage() {
  const { id } = useParams();
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  // Assign plan form state
  const [selectedPlan, setSelectedPlan] = useState('');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [subStatus, setSubStatus] = useState<'active' | 'trial'>('active');
  const [assigning, setAssigning] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get(`/super-admin/tenants/${id}`),
      api.get('/super-admin/plans'),
    ]).then(([tr, pr]) => {
      setTenant(tr.data.tenant);
      setPlans(pr.data.plans);
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  // Pre-select the current plan & billing cycle when tenant loads
  useEffect(() => {
    if (tenant?.active_subscription) {
      setSelectedPlan(String(tenant.active_subscription.saas_plan.id));
      setBillingCycle(tenant.active_subscription.billing_cycle as 'monthly' | 'yearly');
      setSubStatus(tenant.active_subscription.status as 'active' | 'trial');
    }
  }, [tenant]);

  const handleSuspend = async () => {
    await api.post(`/super-admin/tenants/${id}/suspend`);
    toast.success('Workshop suspended');
    load();
  };
  const handleActivate = async () => {
    await api.post(`/super-admin/tenants/${id}/activate`);
    toast.success('Workshop activated');
    load();
  };

  const handleAssignPlan = async () => {
    if (!selectedPlan) return toast.error('Please select a plan');
    setAssigning(true);
    try {
      await api.post(`/super-admin/tenants/${id}/plan`, {
        plan_id: Number(selectedPlan),
        billing_cycle: billingCycle,
        status: subStatus,
      });
      toast.success('Plan assigned successfully');
      load();
    } catch {
      toast.error('Failed to assign plan');
    } finally {
      setAssigning(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading...</div>;
  if (!tenant) return null;

  const currentPlan = tenant.active_subscription?.saas_plan;

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/admin/tenants">
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Button>
        </Link>
        <div className="flex items-center gap-3 flex-1">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">{tenant.name}</h1>
            <p className="text-sm text-muted-foreground">{tenant.email} • {tenant.slug}</p>
          </div>
          <span className={`ml-auto px-3 py-1 rounded-full text-sm font-medium ${STATUS_COLORS[tenant.status]}`}>
            {tenant.status}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current Subscription */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2"><CreditCard className="h-4 w-4" /> Current Subscription</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tenant.active_subscription ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-sm">Plan</span>
                  <Badge>{currentPlan?.label}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-sm">Status</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[tenant.active_subscription.status]}`}>
                    {tenant.active_subscription.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-sm">Billing</span>
                  <span className="text-sm font-medium capitalize">{tenant.active_subscription.billing_cycle}</span>
                </div>
                {tenant.active_subscription.ends_at && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-sm">Renews</span>
                    <span className="text-sm">{new Date(tenant.active_subscription.ends_at).toLocaleDateString('de-DE')}</span>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No active subscription</p>
            )}
          </CardContent>
        </Card>

        {/* Workshop Info */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2"><Building2 className="h-4 w-4" /> Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Phone</span>
              <span className="text-sm">{tenant.phone || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Joined</span>
              <span className="text-sm">{new Date(tenant.created_at).toLocaleDateString('de-DE')}</span>
            </div>
            {tenant.trial_ends_at && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-sm">Trial ends</span>
                <span className="text-sm">{new Date(tenant.trial_ends_at).toLocaleDateString('de-DE')}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Assign / Change Plan */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Assign / Change Plan</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Plan cards */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {plans.filter(p => p).map(p => {
              const isSelected = selectedPlan === String(p.id);
              const isCurrent = currentPlan?.id === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlan(String(p.id))}
                  className={`relative border rounded-lg p-3 text-left transition ${isSelected ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'border-border hover:border-primary/50'}`}
                >
                  {isSelected && (
                    <div className="absolute top-2 right-2 h-4 w-4 rounded-full bg-primary flex items-center justify-center">
                      <Check className="h-2.5 w-2.5 text-white" />
                    </div>
                  )}
                  {isCurrent && !isSelected && (
                    <span className="absolute top-2 right-2 text-[9px] font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full border border-green-200">
                      aktiv
                    </span>
                  )}
                  {isCurrent && isSelected && (
                    <span className="absolute top-2 right-8 text-[9px] font-semibold bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full border border-green-200">
                      aktiv
                    </span>
                  )}
                  <p className="font-semibold text-sm">{p.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">€{p.price_monthly}/mo</p>
                </button>
              );
            })}
          </div>

          <div className="flex gap-3 flex-wrap items-end">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">Billing Cycle</label>
              <Select value={billingCycle} onValueChange={(v) => setBillingCycle(v as 'monthly' | 'yearly')}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground font-medium">Subscription Status</label>
              <Select value={subStatus} onValueChange={(v) => setSubStatus(v as 'active' | 'trial')}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAssignPlan} disabled={assigning || !selectedPlan} className="self-end">
              {assigning ? 'Saving...' : 'Assign Plan'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Suspend / Activate */}
      <Card className="border-dashed">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-muted-foreground">Account Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3">
          {tenant.status === 'suspended' ? (
            <Button variant="outline" className="text-green-600 border-green-300" onClick={handleActivate}>
              <PlayCircle className="h-4 w-4 mr-2" /> Activate Account
            </Button>
          ) : (
            <Button variant="outline" className="text-red-600 border-red-300" onClick={handleSuspend}>
              <PauseCircle className="h-4 w-4 mr-2" /> Suspend Account
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Subscription history */}
      {tenant.subscriptions && tenant.subscriptions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Subscription History</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/30">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Plan</th>
                  <th className="px-4 py-2 text-left font-medium">Status</th>
                  <th className="px-4 py-2 text-left font-medium">Started</th>
                  <th className="px-4 py-2 text-left font-medium">Ended</th>
                </tr>
              </thead>
              <tbody>
                {tenant.subscriptions.map(s => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="px-4 py-2">{s.saas_plan?.label}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${STATUS_COLORS[s.status]}`}>{s.status}</span>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">{new Date(s.starts_at).toLocaleDateString('de-DE')}</td>
                    <td className="px-4 py-2 text-muted-foreground">{s.ends_at ? new Date(s.ends_at).toLocaleDateString('de-DE') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
