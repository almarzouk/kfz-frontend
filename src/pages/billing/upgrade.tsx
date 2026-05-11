import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { CheckCircle2, ArrowLeft, Zap, Loader2, ExternalLink } from 'lucide-react';
import { useTenantPlan } from '@/hooks/useTenantPlan';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { SaasPlan } from '@/types';

export default function UpgradePage() {
  const { plan: currentPlan } = useTenantPlan();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [yearly, setYearly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState<string | null>(null);

  useEffect(() => {
    api.get('/saas/plans').then((r) => setPlans(r.data.plans ?? [])).finally(() => setLoading(false));
    // Handle Stripe cancel return
    if (searchParams.get('stripe') === 'cancel') {
      toast.info('Zahlung abgebrochen. Sie können jederzeit einen Tarif wählen.');
    }
  }, []);

  const handleSelect = async (plan: SaasPlan) => {
    setRedirecting(plan.slug);
    try {
      const res = await api.post('/stripe/checkout', {
        plan: plan.slug,
        billing_cycle: yearly ? 'yearly' : 'monthly',
      });
      // Redirect to Stripe Checkout
      window.location.href = res.data.url;
    } catch (err: any) {
      toast.error(err.response?.data?.message ?? 'Checkout fehlgeschlagen. Bitte erneut versuchen.');
      setRedirecting(null);
    }
  };

  const PLAN_COLORS: Record<string, string> = {
    basic:   'border-gray-200',
    middle:  'border-blue-400 ring-2 ring-blue-400',
    premium: 'border-violet-400',
  };

  const yearlyDiscount = (plan: SaasPlan) => {
    if (!plan.price_monthly || !plan.price_yearly) return 0;
    const monthly12 = plan.price_monthly * 12;
    return Math.round((1 - plan.price_yearly / monthly12) * 100);
  };

  const hasStripePrice = (plan: SaasPlan) => {
    return yearly
      ? !!(plan as any).stripe_price_yearly
      : !!(plan as any).stripe_price_monthly;
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/billing')}>
          <ArrowLeft className="w-4 h-4 mr-1" /> Zurück
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Tarif wählen</h1>
          <p className="text-muted-foreground text-sm">Wählen Sie den passenden Tarif für Ihre Werkstatt.</p>
        </div>
      </div>

      {/* Stripe info banner */}
      <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
        <ExternalLink className="h-4 w-4 shrink-0" />
        <span>Sichere Zahlung über <strong>Stripe</strong> – Sie werden nach der Planauswahl zur Zahlungsseite weitergeleitet.</span>
      </div>

      {/* Billing Toggle */}
      <div className="flex items-center justify-center gap-3">
        <Label>Monatlich</Label>
        <Switch checked={yearly} onCheckedChange={setYearly} />
        <Label>Jährlich <span className="text-green-600 text-xs font-medium ml-1">Bis zu 17% sparen</span></Label>
      </div>

      {loading ? (
        <div className="flex justify-center h-40 items-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Tarife werden geladen…</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const isCurrent = currentPlan?.slug === plan.slug;
            const price = yearly ? plan.price_yearly : plan.price_monthly;
            const discount = yearlyDiscount(plan);
            const stripeReady = hasStripePrice(plan);

            return (
              <Card
                key={plan.id}
                className={`relative flex flex-col ${PLAN_COLORS[plan.slug] ?? 'border-border'}`}
              >
                {plan.slug === 'middle' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="bg-blue-600 text-white px-3 py-1">
                      <Zap className="w-3 h-3 mr-1" /> Beliebtester Tarif
                    </Badge>
                  </div>
                )}
                <CardHeader>
                  <CardTitle className="text-lg">{plan.label}</CardTitle>
                  <CardDescription>
                    <span className="text-3xl font-bold text-foreground">€{(price ?? 0).toFixed(0)}</span>
                    <span className="text-muted-foreground">/{yearly ? 'Jahr' : 'Monat'}</span>
                    {yearly && discount > 0 && (
                      <Badge variant="outline" className="ml-2 text-green-600 border-green-400">
                        -{discount}%
                      </Badge>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <ul className="space-y-2 flex-1">
                    <li className="text-sm text-muted-foreground">
                      <strong>Nutzer:</strong> {plan.max_users === -1 ? 'Unbegrenzt' : plan.max_users}
                    </li>
                    <li className="text-sm text-muted-foreground">
                      <strong>Kunden:</strong> {plan.max_customers === -1 ? 'Unbegrenzt' : plan.max_customers}
                    </li>
                    <li className="text-sm text-muted-foreground">
                      <strong>Speicher:</strong> {plan.storage_gb} GB
                    </li>
                    {(plan.features ?? []).map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />
                        {f.replace(/_/g, ' ')}
                      </li>
                    ))}
                  </ul>

                  {!stripeReady && !isCurrent && (
                    <p className="mt-3 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                      Stripe-Preis noch nicht konfiguriert
                    </p>
                  )}

                  <Button
                    className="mt-4 w-full gap-1.5"
                    variant={isCurrent ? 'outline' : plan.slug === 'middle' ? 'default' : 'outline'}
                    disabled={isCurrent || redirecting === plan.slug || (!stripeReady && !isCurrent)}
                    onClick={() => !isCurrent && handleSelect(plan)}
                  >
                    {redirecting === plan.slug ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Weiterleitung…</>
                    ) : isCurrent ? (
                      'Aktueller Tarif'
                    ) : (
                      <><ExternalLink className="h-3.5 w-3.5" /> Tarif auswählen</>
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
