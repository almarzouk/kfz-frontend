import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth-store';
import type { User, SaasPlan } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Car, Building2, UserCircle, Lock, Phone, MapPin, CheckCircle2,
  Zap, Star, Crown, Sparkles, Loader2, AlertTriangle, ChevronRight,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import api from '@/lib/api';

// ─── Shared plan helpers (identical to register.tsx) ─────────────────────
function PlanIcon({ slug }: { slug: string }) {
  if (slug === 'basic')             return <Zap className="h-5 w-5" />;
  if (slug === 'middle')            return <Star className="h-5 w-5" />;
  if (slug === 'premium')           return <Crown className="h-5 w-5" />;
  if (slug === 'enterprise-custom') return <Sparkles className="h-5 w-5" />;
  return <Zap className="h-5 w-5" />;
}

const PLAN_STYLE: Record<string, { border: string; badge: string; iconBg: string }> = {
  basic:               { border: 'border-gray-200 hover:border-gray-300',     badge: '',                      iconBg: 'bg-gray-100 text-gray-600'      },
  middle:              { border: 'border-blue-400 ring-2 ring-blue-400',       badge: 'bg-blue-600 text-white', iconBg: 'bg-blue-100 text-blue-600'      },
  premium:             { border: 'border-violet-400 hover:border-violet-500',  badge: 'bg-violet-600 text-white', iconBg: 'bg-violet-100 text-violet-600' },
  'enterprise-custom': { border: 'border-amber-400 hover:border-amber-500',    badge: 'bg-amber-500 text-white',  iconBg: 'bg-amber-100 text-amber-600'  },
};

// ─── Step indicator ────────────────────────────────────────────────────────
function StepIndicator({ step }: { step: 1 | 2 }) {
  const steps = [
    { n: 1, label: 'Ihre Daten' },
    { n: 2, label: 'Tarif & Zahlung' },
  ];
  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-center">
          <div className="flex flex-col items-center gap-1">
            <div className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
              step === s.n
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-200'
                : step > s.n
                ? 'bg-emerald-500 text-white'
                : 'bg-gray-100 text-gray-400 border border-gray-200'
            }`}>
              {step > s.n ? <CheckCircle2 className="h-4 w-4" /> : s.n}
            </div>
            <span className={`text-xs font-medium ${step === s.n ? 'text-blue-600' : 'text-gray-400'}`}>
              {s.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`h-0.5 w-16 mx-2 mb-5 transition-all ${step > 1 ? 'bg-emerald-400' : 'bg-gray-200'}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const navigate   = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars

  // Invite info
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError]     = useState('');
  const [tenantName, setTenantName]       = useState('');
  const [prefillEmail, setPrefillEmail]   = useState('');
  const [plans, setPlans]                 = useState<SaasPlan[]>([]);

  // Steps
  const [step, setStep]             = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [yearly, setYearly]         = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SaasPlan | null>(null);

  // Step 1 form
  const [form, setFormState] = useState({
    owner_name: '',
    password: '',
    password_confirm: '',
    phone: '',
    street: '',
    city: '',
  });
  const [errors, setErrors] = useState<Partial<typeof form>>({});

  // ── Load invite info ─────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    api.get(`/invite/${token}`)
      .then(r => {
        setTenantName(r.data.tenant.name);
        setPrefillEmail(r.data.email ?? '');
        setPlans(r.data.plans ?? []);
        // Pre-fill address fields provided by super admin
        setFormState(prev => ({
          ...prev,
          phone:  r.data.phone  ?? '',
          street: r.data.street ?? '',
          city:   r.data.city   ?? '',
        }));
      })
      .catch(err => {
        setInviteError(err?.response?.data?.message ?? 'Ungültiger Einladungslink.');
      })
      .finally(() => setLoadingInvite(false));
  }, [token]);

  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormState(prev => ({ ...prev, [field]: e.target.value }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  // ── Step 1 validation ─────────────────────────────────────────────────
  const validateStep1 = () => {
    const errs: Partial<typeof form> = {};
    if (!form.owner_name.trim())            errs.owner_name = 'Pflichtfeld';
    if (form.password.length < 8)           errs.password = 'Mindestens 8 Zeichen';
    if (form.password !== form.password_confirm)
      errs.password_confirm = 'Passwörter stimmen nicht überein';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ── Accept invite (trial — no Stripe) ────────────────────────────────
  const handleTrialOnly = async () => {
    if (!selectedPlan) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/invite/${token}/accept`, {
        owner_name:    form.owner_name,
        password:      form.password,
        phone:         form.phone,
        street:        form.street,
        city:          form.city,
        plan_slug:     selectedPlan.slug,
        billing_cycle: yearly ? 'yearly' : 'monthly',
      });
      const { token: authToken, user } = res.data;
      localStorage.setItem('token', authToken);
      if ((user as User)?.tenant_id) localStorage.setItem('tenant_id', String((user as User).tenant_id));
      useAuthStore.setState({ user: user as User, token: authToken, isAuthenticated: true });
      toast.success('Willkommen! Ihre 14-tägige Testphase hat begonnen.');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Fehler beim Verarbeiten der Einladung');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Accept invite + Stripe Checkout ──────────────────────────────────
  const handlePayNow = async () => {
    if (!selectedPlan) return;
    setSubmitting(true);
    try {
      // Call start-checkout: validates data, stores credentials temporarily,
      // creates Stripe session. Account is created ONLY after payment via webhook.
      const res = await api.post(`/invite/${token}/start-checkout`, {
        owner_name:    form.owner_name,
        password:      form.password,
        phone:         form.phone,
        street:        form.street,
        city:          form.city,
        plan_slug:     selectedPlan.slug,
        billing_cycle: yearly ? 'yearly' : 'monthly',
      });
      window.location.href = res.data.url;
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Fehler beim Starten der Zahlung');
      setSubmitting(false);
    }
  };

  // ── Render: loading ───────────────────────────────────────────────────
  if (loadingInvite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  // ── Render: error ─────────────────────────────────────────────────────
  if (inviteError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full text-center space-y-4">
          <div className="h-14 w-14 rounded-full bg-red-100 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-7 w-7 text-red-500" />
          </div>
          <h2 className="text-lg font-bold">Einladung ungültig</h2>
          <p className="text-sm text-muted-foreground">{inviteError}</p>
          <Button variant="outline" onClick={() => navigate('/login')}>Zur Anmeldung</Button>
        </div>
      </div>
    );
  }

  // ── Render: Step 1 ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg">

        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-white/80 backdrop-blur rounded-full px-4 py-2 shadow-sm border border-blue-100 mb-4">
            <Car className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-semibold text-blue-700">KFZ-Plans</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900">
            Willkommen bei <span className="text-blue-600">{tenantName}</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Sie wurden eingeladen — richten Sie jetzt Ihren Account ein
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
          <StepIndicator step={step} />

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label>E-Mail</Label>
                <Input className="mt-1" value={prefillEmail} readOnly disabled
                  placeholder="E-Mail" />
                <p className="text-xs text-muted-foreground mt-1">Unveränderlich — entspricht Ihrer Einladung</p>
              </div>

              <div>
                <Label>Ihr vollständiger Name *</Label>
                <div className="relative mt-1">
                  <UserCircle className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Max Mustermann" value={form.owner_name} onChange={set('owner_name')} />
                </div>
                {errors.owner_name && <p className="text-xs text-red-500 mt-1">{errors.owner_name}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Passwort *</Label>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-9" type="password" placeholder="Mind. 8 Zeichen" value={form.password} onChange={set('password')} />
                  </div>
                  {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
                </div>
                <div>
                  <Label>Passwort bestätigen *</Label>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-9" type="password" placeholder="Wiederholen" value={form.password_confirm} onChange={set('password_confirm')} />
                  </div>
                  {errors.password_confirm && <p className="text-xs text-red-500 mt-1">{errors.password_confirm}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Telefon</Label>
                  <div className="relative mt-1">
                    <Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-9" placeholder="+49 123 456789" value={form.phone} onChange={set('phone')} />
                  </div>
                </div>
                <div>
                  <Label>Stadt</Label>
                  <div className="relative mt-1">
                    <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input className="pl-9" placeholder="Berlin" value={form.city} onChange={set('city')} />
                  </div>
                </div>
              </div>

              <div>
                <Label>Straße</Label>
                <div className="relative mt-1">
                  <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Musterstraße 1" value={form.street} onChange={set('street')} />
                </div>
              </div>

              <Button className="w-full mt-2" onClick={() => { if (validateStep1()) setStep(2); }}>
                Weiter zur Tarifauswahl <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Billing toggle */}
              <div className="flex items-center justify-center gap-3 p-3 bg-gray-50 rounded-xl">
                <span className={`text-sm font-medium ${!yearly ? 'text-gray-900' : 'text-gray-400'}`}>Monatlich</span>
                <Switch checked={yearly} onCheckedChange={setYearly} />
                <span className={`text-sm font-medium ${yearly ? 'text-gray-900' : 'text-gray-400'}`}>
                  Jährlich
                  <span className="ml-1.5 text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">–20%</span>
                </span>
              </div>

              {/* Plan cards */}
              <div className="grid grid-cols-1 gap-3">
                {plans.map(plan => {
                  const style = PLAN_STYLE[plan.slug] ?? PLAN_STYLE.basic;
                  const price = yearly ? plan.price_yearly : plan.price_monthly;
                  const isSelected = selectedPlan?.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlan(plan)}
                      className={`relative text-left rounded-xl border-2 p-4 transition-all ${style.border} ${isSelected ? 'ring-2 ring-blue-500 border-blue-500' : ''}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 ${style.iconBg}`}>
                          <PlanIcon slug={plan.slug} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm">{plan.label}</span>
                            {style.badge && (
                              <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${style.badge}`}>
                                {plan.slug === 'middle' ? 'Beliebt' : plan.slug === 'premium' ? 'Pro' : 'Custom'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{plan.label}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          {plan.slug === 'enterprise-custom' ? (
                            <span className="text-sm font-bold text-amber-600">Auf Anfrage</span>
                          ) : price ? (
                            <>
                              <span className="text-lg font-black">{Number(price).toFixed(0)}€</span>
                              <span className="text-xs text-muted-foreground">/{yearly ? 'Jahr' : 'Monat'}</span>
                            </>
                          ) : (
                            <span className="text-sm font-medium text-muted-foreground">Kostenlos</span>
                          )}
                        </div>
                      </div>
                      {isSelected && (
                        <div className="absolute top-2 right-2">
                          <CheckCircle2 className="h-4 w-4 text-blue-500" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2">
                {selectedPlan && selectedPlan.slug !== 'enterprise-custom' && (
                  <>
                    {/* Paid plans — show both options */}
                    {(yearly ? selectedPlan.price_yearly : selectedPlan.price_monthly) ? (
                      <Button className="w-full" disabled={submitting} onClick={handlePayNow}>
                        {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        Jetzt bezahlen &amp; starten
                      </Button>
                    ) : null}
                    <Button variant="outline" className="w-full" disabled={submitting} onClick={handleTrialOnly}>
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      14 Tage kostenlos testen
                    </Button>
                  </>
                )}
                {selectedPlan?.slug === 'enterprise-custom' && (
                  <Button className="w-full bg-amber-500 hover:bg-amber-600" onClick={handleTrialOnly} disabled={submitting}>
                    Testphase starten (Kontakt folgt)
                  </Button>
                )}
                {!selectedPlan && (
                  <p className="text-center text-sm text-muted-foreground">Bitte wählen Sie einen Tarif aus</p>
                )}
              </div>

              <button onClick={() => setStep(1)} className="w-full text-sm text-muted-foreground hover:text-gray-700 transition text-center pt-1">
                ← Zurück zu Schritt 1
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
